import { communityGames, toggleSelection } from './discovery'
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { initialize } from '../../database/database'
import { adapter } from '../../database/testAdapter'
import { repository } from '../../database/repository'
import { catalogRepository } from './repository'
import { catalogService, type Download } from './service'
import { parseCatalog } from './validation'

const fixture = (name: string) =>
  readFileSync('fixtures/catalogs/' + name, 'utf8')
const body = fixture('sample.json')
const sample = parseCatalog(body)
const url = 'https://games.example.org/list'
const response = {
  status: 200,
  body,
  etag: '"abc"',
  modified: 'Thu, 17 Dec 2026 00:00:00 GMT',
}
let sqlite: DatabaseSync,
  db: ReturnType<typeof adapter>,
  repo: ReturnType<typeof catalogRepository>
beforeEach(async () => {
  sqlite = new DatabaseSync(':memory:')
  db = adapter(sqlite)
  await initialize(db)
  repo = catalogRepository(db)
})
afterEach(() => {
  jest.useRealTimers()
  sqlite.close()
})

it('whitelists fields and keeps text inert', () => {
  const parsed = parseCatalog(
    JSON.stringify({
      ...sample,
      name: '<script>test</script>',
      script: 'ignored',
      games: [{ ...sample.games[0], code: 'ignored' }],
    }),
  )
  expect(parsed.name).toBe('<script>test</script>')
  expect(parsed).not.toHaveProperty('script')
  expect(parsed.games[0]).not.toHaveProperty('code')
  expect(sample.games).toHaveLength(11)
})
it.each([
  'malformed.txt',
  'unsupported.json',
  'duplicate.json',
  'unsafe.json',
  'failed-update.json',
  'oversized.json',
])('rejects %s', (file) => {
  expect(() => parseCatalog(fixture(file))).toThrow()
})
it('bounds UTF-8, fields, dates, optional values and normalized destinations', () => {
  expect(() => parseCatalog('🙂'.repeat(131073))).toThrow(/512/)
  const g = sample.games[0]
  for (const patch of [
    { updatedAt: '2026-02-30T00:00:00Z' },
    { author: null },
    { homepage: 'http://example.com' },
    { games: [g, { ...g, id: 'other', url: 'https://KRILLION.IO:443' }] },
    ...[
      { title: 'a'.repeat(101) },
      { id: 'a b' },
      { daily: 1 },
      { tags: [null] },
      { coverUrl: 'https://localhost/image' },
      { url: 'file:///path' },
      { url: 'https://me@example.org' },
    ].map((fields) => ({ games: [{ ...g, ...fields }] })),
  ]) {
    expect(() =>
      parseCatalog(JSON.stringify({ ...sample, ...patch })),
    ).toThrow()
  }
})
it.each([
  'http://public.org',
  'https://localhost',
  'https://a.localhost',
  'https://x.local',
  'https://printer',
  'https://192.168.1.1',
  'https://[::1]',
  'https://[fc00::1]',
  'https://2130706433',
  'https://0x7f000001',
  'https://user:pass@example.org',
  'file:///tmp',
  'https://example.org/#private',
])('blocks %s before transport', async (input) => {
  const download = jest.fn<Download>()
  await expect(catalogService(repo, download).refresh(input)).rejects.toThrow()
  expect(download).not.toHaveBeenCalled()
})
it('shares downloads and conditionally revalidates without replacing games', async () => {
  const download = jest
    .fn<Download>()
    .mockResolvedValueOnce(response)
    .mockResolvedValueOnce({ status: 304, etag: '"new"' })
  const service = catalogService(repo, download)
  const [first, second] = await Promise.all([
    service.refresh(url),
    service.refresh('https://GAMES.example.org:443/list'),
  ])
  expect(first).toEqual(second)
  expect(download).toHaveBeenCalledTimes(1)
  expect(download.mock.calls[0][1]).toEqual({ etag: null, modified: null })
  expect(await service.refresh(url)).toMatchObject({
    status: 'unchanged',
    source: { catalog: sample, etag: '"new"', modified: response.modified },
  })
  expect(download.mock.calls[1][1]).toEqual({
    etag: response.etag,
    modified: response.modified,
  })
})
it('recovers offline and keeps the whole snapshot after failed refreshes', async () => {
  const original = (
    await catalogService(repo, async () => response).refresh(url)
  ).source
  for (const download of [
    async () => {
      throw new Error('offline')
    },
    async () => ({ status: 302 }),
    async () => ({ status: 503 }),
    async () => ({ ...response, body: fixture('failed-update.json') }),
    async () => ({
      ...response,
      body: JSON.stringify({ ...sample, id: 'different' }),
    }),
  ]) {
    const result = await catalogService(
      catalogRepository(db),
      download,
    ).refresh(url)
    expect(result).toEqual({
      status: 'cached',
      source: original,
      error: expect.any(String),
    })
    expect(await repo.get(url)).toEqual(original)
  }
})
it('rejects redirects and 304 on first fetch, duplicate IDs and disabled sources', async () => {
  for (const status of [301, 307, 304])
    await expect(
      catalogService(repo, async () => ({ status })).refresh(url),
    ).rejects.toThrow(String(status))
  const download = jest.fn<Download>().mockResolvedValue(response)
  const service = catalogService(repo, download)
  await service.refresh(url)
  await expect(service.refresh(url + '2')).rejects.toThrow('Duplicate')
  await repo.setEnabled(url, false)
  await expect(service.refresh(url)).rejects.toThrow('disabled')
  expect(download).toHaveBeenCalledTimes(2)
  await repo.setEnabled(url, true)
  await service.refresh(url)
  expect(await repo.all()).toHaveLength(1)
})
it('stops stalled requests at the deadline', async () => {
  jest.useFakeTimers()
  const download = jest
    .fn<Download>()
    .mockImplementation(() => new Promise(() => {}))
  const check = expect(
    catalogService(repo, download).refresh(url),
  ).rejects.toThrow('timed out')
  await jest.advanceTimersByTimeAsync(15000)
  await check
  expect(download.mock.calls[0][2].aborted).toBe(true)
})
it('cancels shared transport only after the last caller leaves', async () => {
  const download = jest
    .fn<Download>()
    .mockImplementation(() => new Promise(() => {}))
  const service = catalogService(repo, download)
  const a = new AbortController(),
    b = new AbortController()
  const one = service.refresh(url, a.signal),
    two = service.refresh(url, b.signal)
  await new Promise((resolve) => setTimeout(resolve, 0))
  a.abort()
  await expect(one).rejects.toThrow('cancelled')
  expect(download.mock.calls[0][2].aborted).toBe(false)
  b.abort()
  await expect(two).rejects.toThrow('cancelled')
  expect(download.mock.calls[0][2].aborted).toBe(true)
  expect(await repo.get(url)).toBeNull()
})
it('saves explicitly, keeps user edits and never resurrects removed sources', async () => {
  const library = repository(db)
  const original = (
    await catalogService(repo, async () => response).refresh(url)
  ).source
  expect(await library.all()).toHaveLength(2)
  const game = sample.games[1]
  const saved = await repo.addToLibrary(url, game.id)
  await library.update(saved.id, {
    ...game,
    title: 'Mine',
    category: 'Personal',
  })
  const edited = await library.toggleFavourite(saved.id)
  await expect(repo.addToLibrary(url, game.id)).rejects.toThrow('already')
  const changed = {
    ...sample,
    games: [{ ...game, url: 'https://new.example.org/' }],
  }
  await catalogService(repo, async () => ({
    status: 200,
    body: JSON.stringify(changed),
  })).refresh(url)
  expect((await repo.get(url))?.catalog).toEqual(changed)
  expect(await library.byId(saved.id)).toEqual(edited)
  await repo.remove(url)
  await expect(repo.store(url, sample, response, original)).rejects.toThrow(
    'changed',
  )
  expect(await repo.all()).toEqual([])
  expect(await library.byId(saved.id)).toEqual(edited)
})
it('rolls back v6 DDL then preserves populated v5 tables on retry', async () => {
  sqlite.exec(`DROP TABLE catalog_sources; PRAGMA user_version=5;
 INSERT INTO reminders(id,gameId,enabled,hour,minute,kind,days) VALUES('wordle','wordle',1,8,30,'daily','[]');
 INSERT INTO settings VALUES('notifications','{"sound":true}');`)
  const snapshot = () =>
    ['games', 'settings', 'reminders'].map((table) =>
      sqlite.prepare('SELECT * FROM ' + table).all(),
    )
  const before = snapshot()
  await expect(
    initialize({
      ...db,
      async execAsync(sql) {
        await db.execAsync(sql)
        if (sql.includes('CREATE TABLE catalog_sources'))
          throw new Error('disk full')
      },
    }),
  ).rejects.toThrow('disk full')
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 5,
  })
  await initialize(db)
  expect(snapshot()).toEqual(before)
  expect(await repo.all()).toEqual([])
})
it('keeps validators, timestamp and games on SQLite update failure', async () => {
  const first = await catalogService(repo, async () => response).refresh(url)
  sqlite.exec(
    "CREATE TRIGGER fail_write AFTER UPDATE ON catalog_sources BEGIN SELECT RAISE(ABORT,'disk error'); END;",
  )
  const service = catalogService(repo, async () => ({
    status: 200,
    etag: '"changed"',
    body: JSON.stringify({
      ...sample,
      version: 'next',
      games: sample.games.slice(1),
    }),
  }))
  expect(await service.refresh(url)).toMatchObject({
    status: 'cached',
    source: first.source,
    error: expect.stringContaining('disk error'),
  })
  expect(await repo.get(url)).toEqual(first.source)
})
it('accepts safe optional links and does not send control characters in validators', async () => {
  const homepage = 'https://example.org/catalog'
  const catalog = {
    ...sample,
    homepage,
    games: [{ ...sample.games[0], coverUrl: homepage + '/cover.jpg' }],
  }
  const download = jest.fn<Download>().mockResolvedValue({
    status: 200,
    body: JSON.stringify(catalog),
    etag: 'bad\r\nHeader: value',
    modified: 'a'.repeat(513),
  })
  const service = catalogService(repo, download)
  expect((await service.refresh(url)).source.catalog).toEqual(catalog)
  await service.refresh(url)
  expect(download.mock.calls[1][1]).toEqual({ etag: null, modified: null })
})
it('previews without writing, confirms the displayed snapshot once and rejects duplicate URL or ID', async () => {
  const download = jest.fn<Download>().mockResolvedValue(response)
  const service = catalogService(repo, download)
  const signal = new AbortController().signal
  const preview = await service.preview(url, signal)
  expect(preview.catalog).toEqual(sample)
  expect(await repo.all()).toEqual([])
  const results = await Promise.allSettled([
    preview.confirm(),
    preview.confirm(),
  ])
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
  await expect(
    service.preview('https://GAMES.example.org:443/list', signal),
  ).rejects.toThrow('Duplicate')
  expect(download).toHaveBeenCalledTimes(1)
  await expect(service.preview(url + '2', signal)).rejects.toThrow('Duplicate')
  expect(await repo.all()).toHaveLength(1)
  expect(await repository(db).all()).toHaveLength(2)
})
it('limits installed sources including disabled catalogs and releases space on removal', async () => {
  const single = { ...sample, games: [sample.games[0]] }
  for (let i = 0; i < 12; i++)
    await repo.store(url + i, { ...single, id: 's' + i }, response)
  await repo.setEnabled(url + '1', false)
  await expect(repo.store(url, single, response)).rejects.toThrow('12 sources')
  const download = jest.fn<Download>()
  await expect(
    catalogService(repo, download).preview(url, new AbortController().signal),
  ).rejects.toThrow('12 sources')
  expect(download).not.toHaveBeenCalled()
  await repo.remove(url + '1')
  await repo.store(url, single, response)
  expect(await repo.all()).toHaveLength(12)
})
it('measures aggregate UTF-8 bytes, excluding the replaced row, and keeps a smaller valid cache on overflow', async () => {
  // Seed the other rows directly so this test focuses on the atomic SQL predicate.
  const big = {
    ...sample,
    games: Array.from({ length: 160 }, (_, i) => ({
      id: 'g' + i,
      title: 'Tiles',
      description: '界'.repeat(980),
      url: 'https://games.example.org/' + i,
      category: 'Logic',
    })),
  }
  for (let i = 0; i < 8; i++) {
    const id = 's' + i
    await db.runAsync(
      'INSERT INTO catalog_sources (id,url,refreshedAt,manifest) VALUES(?,?,0,?)',
      id,
      url + i,
      JSON.stringify({ ...big, id }),
    )
  }
  const first = await repo.store(url, sample, response)
  const updated = await repo.store(url, sample, response, first)
  await expect(repo.store(url, big, response, updated)).rejects.toThrow('4 MiB')
  await expect(
    repo.store(url + 'extra', { ...big, id: 'extra' }, response),
  ).rejects.toThrow('4 MiB')
  expect(await repo.get(url)).toEqual(updated)
})
it('filters enabled games by source, title, description, tags and category, with URL-based selection', async () => {
  const one = await repo.store(url, sample, response)
  const two = await repo.store(url + '2', { ...sample, id: 'second' }, response)
  const disabled = { ...two, enabled: false }
  const game = sample.games[0]
  const sources = [one, disabled]
  for (const query of [
    game.title.toUpperCase(),
    game.description,
    game.tags![0],
  ]) {
    expect(communityGames(sources, query, game.category)).toContainEqual({
      source: one,
      game,
    })
  }
  expect(communityGames(sources, '', 'unknown')).toEqual([])
  expect(communityGames(sources, '', '', two.url)).toEqual([])
  expect(communityGames([one, two], '', '', two.url)).toHaveLength(11)
  const selected = toggleSelection([], { game, source: one })
  expect(toggleSelection(selected, { game, source: two })).toEqual([])
})
