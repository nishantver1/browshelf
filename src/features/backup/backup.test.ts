import { afterEach, expect, it, jest } from '@jest/globals'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { adapter } from '../../database/testAdapter'
import { initialize } from '../../database/database'
import { repository } from '../../database/repository'
import { reminderStore } from '../../database/reminders'
import { statisticsStore, localDay } from '../../database/statistics'
import { initial } from '../reminders/model'
import {
  reconcile,
  type Snapshot,
  type Scheduler,
} from '../reminders/scheduler'
import { catalogRepository } from '../catalogs/repository'
import { catalogService } from '../catalogs/service'
import { parseCatalog } from '../catalogs/validation'
import { officialUrl } from '../catalogs/official'
import { backupEngine, backupFilename } from './engine'
import { maxBytes, maxGames, parseBackup, sections } from './format'

const opened: DatabaseSync[] = []
afterEach(() => {
  for (const db of opened.splice(0)) db.close()
})
async function setup(sync = jest.fn(async (_state: Snapshot) => {})) {
  const sql = new DatabaseSync(':memory:')
  opened.push(sql)
  const db = adapter(sql)
  await initialize(db)
  const engine = backupEngine(db, (task) => task(), sync)
  return {
    db,
    sql,
    engine,
    sync,
    repo: repository(db),
    rem: reminderStore(db),
    catalogs: catalogRepository(db),
    stats: statisticsStore(db),
  }
}
const merge = { mode: 'merge' } as const
const replace = { mode: 'replace', confirmed: true } as const
const game = {
  id: 'example',
  url: 'https://example.org/',
  title: 'Example',
  category: 'Word',
  fullscreen: true,
  agent: 'desktop',
  favourite: true,
  blockingOverride: 'off',
}
function file(data: object) {
  return JSON.stringify({
    formatVersion: 1,
    appVersion: '1.0.0',
    createdAt: '2026-12-17T00:00:00.000Z',
    ...data,
  })
}
const catalog = readFileSync('fixtures/catalogs/official.json', 'utf8')
it('round trips selected data without history, snoozes, native state, filters or cached manifests', async () => {
  const a = await setup()
  const g = await a.repo.add(game)
  await a.repo.toggleFavourite(g.id)
  await a.repo.setOverride(g.id, 'off')
  await a.repo.setPlayer(g.id, { agent: 'desktop', fullscreen: true })
  await a.repo.played(g.id)
  await a.repo.set('theme', 'light')
  await a.repo.set('layout', 'list')
  await a.repo.updateBlocking((b) => ({
    ...b,
    enabled: true,
    network: true,
    blocked: ['ads.example.org'],
    domains: ['*.example.net'],
    easyList: true,
    easyPrivacy: true,
  }))
  await a.rem.configure({ style: 'Minimal', sound: false })
  await a.rem.save({
    ...initial(g.id),
    enabled: true,
    kind: 'custom',
    days: [0, 3],
  })
  await a.rem.snooze(g.id, 30)
  await a.rem.save({
    ...initial('digest'),
    enabled: true,
    selection: ['wordle'],
  })
  await a.stats.apply(
    {
      id: 'native-private',
      rows: [{ game: g.id, count: 32, source: 'BUNDLED', day: localDay() }],
    },
    0,
  )
  await a.catalogs.store(officialUrl, parseCatalog(catalog), {
    etag: 'private',
    modified: null,
  })
  await a.catalogs.setEnabled(officialUrl, false)
  await a.db.runAsync("INSERT INTO settings VALUES('other','private')")
  const before = a.sql.prepare('SELECT total_changes() n').get()
  expect(parseBackup(await a.engine.exportBackup()).statistics).toBeUndefined()
  const raw = await a.engine.exportBackup(sections)
  expect(a.sql.prepare('SELECT total_changes() n').get()).toEqual(before)
  expect(raw).not.toMatch(
    /lastPlayedAt|snooze|private|manifest|revision|etag|refreshedAt|identifier|updatedAt|coverId/i,
  )
  const b = await setup()
  await b.db.runAsync("INSERT INTO settings VALUES('other','keep')")
  const preview = await b.engine.preview(raw, replace)
  expect(preview.gamesToAdd).toEqual([g.id])
  expect(preview.settingsToUpdate).toHaveLength(4)
  expect(preview.invalid).toEqual([])
  expect(await b.repo.byId(g.id)).toBeNull()
  expect(b.sync).not.toHaveBeenCalled()
  expect(await b.engine.restore(raw, replace)).toEqual({
    ...preview,
    schedules: 'reconciled',
  })
  expect(await b.repo.byId(g.id)).toMatchObject({
    id: g.id,
    favourite: true,
    blockingOverride: 'off',
    player: { agent: 'desktop', fullscreen: true },
    lastPlayedAt: null,
  })
  expect(
    (await b.rem.read()).reminders.find((r) => r.id === g.id)?.snooze,
  ).toBeNull()
  expect((await b.stats.read()).total).toBe(32)
  expect((await b.stats.state()).epoch).toBe(1)
  expect((await b.catalogs.all())[0]).toMatchObject({
    enabled: false,
    refreshedAt: 0,
    etag: null,
    catalog: { games: [] },
  })
  expect(
    b.sql.prepare("SELECT value FROM settings WHERE key='other'").get(),
  ).toEqual({ value: 'keep' })
  expect(parseBackup(await b.engine.exportBackup(sections))).toEqual({
    ...parseBackup(raw),
    createdAt: expect.any(String),
  })
})
it('remaps collisions and URL duplicates, preserves edits and prevents repeated imports', async () => {
  const a = await setup()
  const local = await a.repo.add(game)
  const raw = file({
    games: [
      { ...game, id: 'wordle', url: 'https://other.org/' },
      { ...game, url: 'https://EXAMPLE.org:443', title: 'Do not overwrite' },
    ],
    reminders: ['wordle', 'example'].map((id) => ({
      id,
      enabled: true,
      kind: 'daily',
      hour: 8,
      minute: 5,
      days: [],
      selection: [],
    })),
    statistics: {
      sources: [{ source: 'CUSTOM', count: 1 }],
      days: [],
      games: [{ game: 'example', count: 1 }],
    },
  })
  const p = await a.engine.preview(raw, merge)
  expect(p.duplicateGames).toEqual(['example'])
  expect(p.remapped).toEqual([
    { from: 'wordle', to: 'restored-1' },
    { from: 'example', to: local.id },
  ])
  await a.engine.restore(raw, merge)
  await a.engine.restore(raw, merge)
  expect((await a.rem.read()).reminders.map((r) => r.id).sort()).toEqual(
    [local.id, 'restored-1'].sort(),
  )
  expect(await a.repo.byId(local.id)).toMatchObject({
    title: 'Example',
    favourite: false,
  })
  expect((await a.stats.read()).games[0].game).toBe(local.id)
  expect((await a.stats.read()).total).toBe(1)
  expect((await a.repo.byId('wordle'))?.url).toContain('nytimes')
})
it('uses only required links for reminders and refuses unrelated games with matching IDs', async () => {
  const a = await setup(),
    b = await setup()
  await a.rem.save({
    ...initial('digest'),
    enabled: true,
    selection: ['wordle'],
  })
  const raw = await a.engine.exportBackup(['reminders'])
  expect(JSON.parse(raw).links).toHaveLength(1)
  expect(raw).not.toMatch(/category|favourite|notifications/)
  await b.db.runAsync("UPDATE games SET id='different' WHERE id='wordle'")
  await b.engine.restore(raw, merge)
  expect((await b.rem.read()).reminders[0].selection).toEqual(['different'])
  await b.repo.remove('different')
  expect((await b.engine.preview(raw, replace)).invalid[0]).toMatch(
    /Missing destination/,
  )
  await expect(b.engine.restore(raw, replace)).rejects.toThrow('Missing')
})
it('refuses implicit replace, missing sections and cascades into unselected records', async () => {
  const a = await setup()
  await a.rem.save(initial('wordle'))
  await a.stats.apply(
    {
      id: 'one',
      rows: [{ game: 'wordle', day: localDay(), count: 1, source: 'CUSTOM' }],
    },
    0,
  )
  const raw = file({ games: [] })
  await expect(a.engine.restore(raw, { mode: 'replace' })).rejects.toThrow(
    'confirmation',
  )
  await expect(
    a.engine.restore(raw, { ...replace, sections: ['theme'] }),
  ).rejects.toThrow('absent')
  expect((await a.engine.preview(raw, replace)).invalid).toHaveLength(2)
  await expect(a.engine.restore(raw, replace)).rejects.toThrow('unselected')
  expect(await a.repo.byId('wordle')).toBeTruthy()
  expect(a.sync).not.toHaveBeenCalled()
  const full = file({
    games: [],
    reminders: [],
    statistics: { sources: [], days: [], games: [] },
  })
  await a.engine.restore(full, replace)
  expect((await a.rem.read()).games).toEqual([])
  expect((await a.stats.read()).total).toBe(0)
})
it('selective replace updates only requested settings and merge preserves explicit preferences', async () => {
  const a = await setup()
  await a.repo.set('theme', 'system')
  const raw = file({ theme: 'light', layout: 'list', games: [] })
  await a.engine.restore(raw, merge)
  expect(await a.repo.preferences()).toEqual({
    theme: 'system',
    layout: 'list',
  })
  await a.engine.restore(raw, { ...replace, sections: ['theme'] })
  expect(await a.repo.preferences()).toEqual({ theme: 'light', layout: 'list' })
  expect(await a.repo.byId('wordle')).toBeTruthy()
  expect(a.sync).toHaveBeenCalledTimes(1)
})
it('rolls back earlier deletes and inserts on a late failure without touching schedules', async () => {
  const a = await setup()
  await a.rem.save(initial('wordle'))
  const before = await a.rem.read()
  a.sql.exec(
    "CREATE TRIGGER fail BEFORE INSERT ON settings BEGIN SELECT RAISE(ABORT,'interrupted'); END",
  )
  await expect(
    a.engine.restore(
      file({ games: [game], theme: 'light', reminders: [] }),
      replace,
    ),
  ).rejects.toThrow('interrupted')
  expect(await a.rem.read()).toEqual(before)
  expect(a.sync).not.toHaveBeenCalled()
})
it('restores subscriptions offline, deduplicates and requires a successful identity-matched manual refresh', async () => {
  const a = await setup()
  const raw = file({
    catalogs: [{ id: 'browshelf.official', url: officialUrl, enabled: true }],
  })
  const download = jest.fn(async () => ({ status: 200, body: catalog }))
  const service = catalogService(a.catalogs, download)
  await a.engine.restore(raw, merge)
  expect((await a.engine.restore(raw, merge)).conflicts).toHaveLength(1)
  expect(await a.catalogs.all()).toHaveLength(1)
  expect(download).not.toHaveBeenCalled()
  download.mockResolvedValueOnce({
    status: 200,
    body: catalog.replace('browshelf.official', 'other'),
  })
  await expect(service.refresh(officialUrl)).rejects.toThrow('changed')
  expect(
    (await service.refresh(officialUrl)).source.catalog.games,
  ).toHaveLength(71)
  await a.engine.restore(raw, replace)
  expect((await a.catalogs.all())[0].catalog.games).toHaveLength(71)
  expect(download).toHaveBeenCalledTimes(2)
})
it('commits before schedule reconciliation, recovers after bridge failure and removes stale schedules', async () => {
  const pending = ['browshelf:stale', 'external']
  const api: Scheduler = {
    getAllScheduledNotificationsAsync: async () =>
      pending.map((identifier) => ({ identifier })),
    cancelScheduledNotificationAsync: async (id) => {
      pending.splice(pending.indexOf(id), 1)
    },
    scheduleNotificationAsync: async (r) => {
      pending.push(r.identifier)
      return r.identifier
    },
  }
  let interrupted = true
  const sync = jest.fn(async (state: Snapshot) => {
    if (interrupted) throw Error('offline')
    await reconcile(api, state, true)
  })
  const a = await setup(sync)
  await a.rem.save({ ...initial('wordle'), enabled: true })
  const raw = await a.engine.exportBackup(['reminders'])
  await a.rem.remove('wordle')
  expect((await a.engine.restore(raw, replace)).schedules).toBe('pending')
  expect((await a.rem.read()).reminders).toHaveLength(1)
  interrupted = false
  await sync(await a.rem.read())
  await a.engine.restore(raw, replace)
  expect(pending).toEqual([
    'external',
    expect.stringContaining('browshelf:wordle:'),
  ])
  await a.engine.restore(file({ reminders: [] }), replace)
  expect(pending).toEqual(['external'])
})
it('rejects unsafe saved addresses on export without mutating them or blocking unrelated exports', async () => {
  const a = await setup()
  const saved = await a.repo.add({ ...game, url: game.url + '?token=secret' })
  await expect(a.engine.exportBackup()).rejects.toThrow('URL')
  expect(JSON.parse(await a.engine.exportBackup(['theme'])).theme).toBe('dark')
  expect((await a.repo.byId(saved.id))?.url).toBe(saved.url)
})
it.each([
  ['malformed', '{'],
  ['deep nesting', '['.repeat(10000) + ']'.repeat(10000)],
  ['excess separators', '[' + '0,'.repeat(65001) + '0]'],
  ['unsupported', file({ formatVersion: 2, theme: 'light' })],
  ['oversize', ' '.repeat(maxBytes + 1)],
  ['multibyte', '💜'.repeat(maxBytes / 4 + 1)],
  ['unknown fields', file({ theme: 'light', cookies: 'secret' })],
  ['identifier', file({ games: [{ ...game, id: 'digest' }] })],
  ['bad toggle', file({ games: [{ ...game, favourite: 'false' }] })],
  ['long string', file({ games: [{ ...game, title: 'A'.repeat(101) }] })],
  ['excess records', file({ games: Array(maxGames + 1).fill(game) })],
  [
    'normalized duplicates',
    file({
      games: [game, { ...game, id: 'other', url: 'https://EXAMPLE.ORG:443' }],
    }),
  ],
  ['unsafe scheme', file({ games: [{ ...game, url: 'javascript:alert(1)' }] })],
  [
    'credentials',
    file({ games: [{ ...game, url: 'https://user:pass@example.org' }] }),
  ],
  [
    'token',
    file({
      games: [{ ...game, url: 'https://example.org/#access_token=abc' }],
    }),
  ],
  [
    'private source',
    file({
      catalogs: [{ id: 'a', url: 'https://localhost/catalog', enabled: false }],
    }),
  ],
  [
    'spoofed official source',
    file({
      catalogs: [
        {
          id: 'browshelf.official',
          url: 'https://example.com/file',
          enabled: true,
        },
      ],
    }),
  ],
  [
    'bad day',
    file({
      games: [game],
      reminders: [
        {
          id: 'example',
          enabled: true,
          kind: 'weekly',
          days: [7],
          hour: 7,
          minute: 5,
          selection: [],
        },
      ],
    }),
  ],
  [
    'invalid statistics',
    file({
      statistics: { sources: [], days: [{ day: 1, count: 2 }], games: [] },
    }),
  ],
  [
    'prototype',
    '{"formatVersion":1,"appVersion":"1.0.0","createdAt":"2026-12-17T00:00:00.000Z","theme":"light","__proto__":{}}',
  ],
] as const)('rejects %s in both preview and restore', async (_, raw) => {
  const a = await setup()
  expect((await a.engine.preview(raw, replace)).invalid).toHaveLength(1)
  await expect(a.engine.restore(raw, replace)).rejects.toThrow()
  expect(a.sync).not.toHaveBeenCalled()
  expect(await a.repo.byId('wordle')).toBeTruthy()
})

it('produces a portable filename and validates the documented example', () => {
  expect(backupFilename(new Date('2026-12-17T00:00:00Z'))).toBe(
    'BrowShelf-2026-12-17T00-00-00-000Z.browshelf',
  )
  const raw = readFileSync('docs/backup-format.md', 'utf8')
    .split('```json\n')[1]
    .split('```')[0]
  expect(parseBackup(raw).games?.[0].id).toBe('example')
})
it('preserves unselected relationships on a same-URL replacement', async () => {
  const a = await setup()
  const local = await a.repo.add(game)
  await a.rem.save(initial(local.id))
  await a.stats.apply(
    {
      id: 'batch',
      rows: [{ source: 'CUSTOM', day: localDay(), game: local.id, count: 3 }],
    },
    0,
  )
  const result = await a.engine.restore(file({ games: [game] }), replace)
  expect(result.remapped).toEqual([{ from: game.id, to: local.id }])
  expect((await a.rem.read()).reminders[0].id).toBe(local.id)
  expect((await a.stats.read()).games[0].count).toBe(3)
  expect(await a.repo.byId(local.id)).toMatchObject({
    favourite: true,
    blockingOverride: 'off',
  })
})
it('blocks aggregate source overflow and leaves subscriptions intact', async () => {
  const a = await setup()
  const catalogs = Array.from({ length: 12 }, (_, i) => ({
    id: 'source-' + i,
    url: 'https://example.org/' + i,
    enabled: false,
  }))
  await a.engine.restore(file({ catalogs }), merge)
  const raw = file({
    catalogs: [{ id: 'extra', url: 'https://example.org/next', enabled: true }],
  })
  expect((await a.engine.preview(raw, merge)).invalid[0]).toContain('limit')
  await expect(a.engine.restore(raw, merge)).rejects.toThrow('limit')
  expect(await a.catalogs.all()).toHaveLength(12)
})
it('rejects invalid custom domains and duplicate normalized allowlist entries', async () => {
  const a = await setup()
  const blocking = await a.repo.blocking()
  for (const patch of [
    { blocked: ['https://host.org'] },
    { domains: ['Example.org', 'example.org.'] },
    { network: 'true' },
  ]) {
    await expect(
      a.engine.restore(file({ blocking: { ...blocking, ...patch } }), replace),
    ).rejects.toThrow()
  }
  expect(await a.repo.blocking()).toEqual(blocking)
})
it('rechecks the destination after preview and snapshots queued options at submission', async () => {
  const a = await setup()
  const raw = file({ games: [], theme: 'light' })
  const options = { ...replace, sections: ['games'] as ('games' | 'theme')[] }
  expect((await a.engine.preview(raw, options)).invalid).toEqual([])
  await a.rem.save(initial('wordle'))
  const attempt = a.engine.restore(raw, options)
  options.sections[0] = 'theme'
  await expect(attempt).rejects.toThrow('unselected')
  expect((await a.repo.preferences()).theme).toBe('dark')
})
it('ignores JSON punctuation and escaped quotes in text, and treats SQL as literal text', async () => {
  const a = await setup()
  const title = '[[[[[["}},] DROP TABLE games; --'
  await a.engine.restore(file({ games: [{ ...game, title }] }), merge)
  expect((await a.repo.byId(game.id))?.title).toBe(title)
  expect(await a.repo.byId('wordle')).toBeTruthy()
})
