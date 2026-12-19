import { reminderStore } from './reminders'
import { initial } from '../features/reminders/model'
import { requests } from '../features/reminders/scheduler'
import { statisticsStore, localDay, type Batch } from './statistics'
import {
  statisticsService,
  type CounterModule,
} from '../features/blocking/statistics'
import { afterEach, beforeEach, expect, it } from '@jest/globals'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initialize, type Database } from './database'
import { repository, InputError } from './repository'
import { catalog, starterGames } from '../features/catalog/catalog'

import { adapter } from './testAdapter'
let dir: string,
  sqlite: DatabaseSync,
  db: Database,
  repo: ReturnType<typeof repository>
function open() {
  sqlite = new DatabaseSync(join(dir, 'library.db'))
  db = adapter(sqlite)
  repo = repository(db)
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'browshelf-'))
  open()
})
afterEach(() => {
  if (sqlite.isOpen) sqlite.close()
  rmSync(dir, { recursive: true, force: true })
})
const details = {
  title: "Player's game",
  category: ' Puzzle ',
  url: 'https://Example.com:443/play?q=a%2Fb#one',
}
it('sets connection pragmas and seeds only once', async () => {
  await initialize(db)
  await initialize(db)
  expect(await db.getFirstAsync('PRAGMA foreign_keys')).toEqual({
    foreign_keys: 1,
  })
  expect(await db.getFirstAsync('PRAGMA journal_mode')).toEqual({
    journal_mode: 'wal',
  })
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 6,
  })
  expect(await repo.all()).toMatchObject(starterGames)
})
it('rolls back schema and seeds on failure and can retry', async () => {
  await expect(
    initialize({
      ...db,
      async runAsync() {
        throw new Error('disk full')
      },
    }),
  ).rejects.toThrow('disk full')
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 0,
  })
  await initialize(db)
  expect(await repo.all()).toHaveLength(2)
})
it('refuses a newer schema without changing it', async () => {
  await initialize(db)
  await db.execAsync('PRAGMA user_version=42')
  await expect(initialize(db)).rejects.toThrow('Unsupported')
  expect(await repo.all()).toHaveLength(2)
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 42,
  })
})
it('binds values and preserves identity, favourites, edits and play time across reopening', async () => {
  await initialize(db)
  const game = await repo.add(details)
  expect(game).toMatchObject({
    category: 'Puzzle',
    title: details.title,
    url: 'https://example.com/play?q=a%2Fb#one',
    lastPlayedAt: null,
  })
  await repo.toggleFavourite(game.id)
  await repo.played(game.id)
  const edited = await repo.update(game.id, {
    title: "'; DELETE FROM games; --",
    category: 'New',
    url: 'http://example.org/',
  })
  sqlite.close()
  open()
  await initialize(db)
  expect(await repo.byId(game.id)).toEqual(edited)
  expect(edited).toMatchObject({
    createdAt: game.createdAt,
    favourite: true,
    lastPlayedAt: expect.any(Number),
    category: 'New',
    url: 'http://example.org/',
  })
  expect(await repo.all()).toHaveLength(3)
})
it('rejects equivalent URLs on add and edit but respects queries and fragments', async () => {
  await initialize(db)
  const game = await repo.add(details)
  await expect(
    repo.add({ ...details, url: ' https://EXAMPLE.com/play?q=a%2Fb#one ' }),
  ).rejects.toThrow('already')
  await expect(repo.update(game.id, starterGames[0])).rejects.toThrow('already')
  expect(await repo.byId(game.id)).toEqual(game)
  await repo.add({ ...details, url: game.url + '2' })
  await repo.add({ ...details, url: game.url.replace('q=a', 'q=b') })
  expect(await repo.all()).toHaveLength(5)
})
it('rejects unsafe edits and empty fields', async () => {
  await initialize(db)
  for (const change of [
    { title: ' ' },
    { category: '' },
    { url: 'javascript:alert(1)' },
    { url: 'https://a:b@example.org' },
  ]) {
    await expect(
      repo.update('wordle', { ...details, ...change }),
    ).rejects.toThrow(InputError)
  }
  expect(await repo.byId('wordle')).toMatchObject(starterGames[0])
})
it('keeps an empty library empty until an explicit addition', async () => {
  await initialize(db)
  await repo.add(details)
  for (const game of await repo.all()) await repo.remove(game.id)
  sqlite.close()
  open()
  await initialize(db)
  expect(await repo.all()).toEqual([])
  expect(await repo.byId('wordle')).toBeNull()
  expect((await repo.add(starterGames[0])).cover).toEqual(starterGames[0].cover)
})
it('persists preference updates independently', async () => {
  await initialize(db)
  expect(await repo.preferences()).toEqual({ theme: 'dark', layout: 'grid' })
  await repo.set('theme', 'light')
  await repo.set('layout', 'list')
  await repo.set('theme', 'system')
  sqlite.close()
  open()
  await initialize(db)
  expect(await repo.preferences()).toEqual({ theme: 'system', layout: 'list' })
})
it('propagates read and write failures', async () => {
  await initialize(db)
  sqlite.close()
  await expect(repo.all()).rejects.toThrow()
  await expect(repo.add(details)).rejects.toThrow()
  await expect(repo.set('layout', 'list')).rejects.toThrow()
})

it('upgrades a populated v1 file without reseeding or losing settings', async () => {
  await db.execAsync(`
CREATE TABLE games(id TEXT PRIMARY KEY,title TEXT,url TEXT UNIQUE,coverId TEXT,category TEXT,favourite INTEGER,createdAt INTEGER,updatedAt INTEGER,lastPlayedAt INTEGER);
INSERT INTO games VALUES('custom','Mine','https://example.org/',NULL,'Trivia',1,1,2,3);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);
INSERT INTO settings VALUES('theme','light');
PRAGMA user_version=1;`)
  await expect(
    initialize({
      ...db,
      async execAsync(sql) {
        await db.execAsync(sql)
        if (sql.includes('ALTER TABLE')) throw new Error('interrupted')
      },
    }),
  ).rejects.toThrow('interrupted')
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 1,
  })
  await initialize(db)
  expect(await repo.all()).toMatchObject([
    {
      id: 'custom',
      title: 'Mine',
      favourite: true,
      lastPlayedAt: 3,
      player: { fullscreen: false, agent: 'mobile' },
    },
  ])
  expect((await repo.preferences()).theme).toBe('light')
})
it('stores player defaults independently by game across restarts', async () => {
  await initialize(db)
  const prefs = { fullscreen: true, agent: 'desktop' } as const
  await repo.setPlayer('wordle', prefs)
  sqlite.close()
  open()
  await initialize(db)
  expect((await repo.byId('wordle'))?.player).toEqual(prefs)
  expect((await repo.byId('krillion'))?.player).toEqual({
    fullscreen: false,
    agent: 'mobile',
  })
  await expect(repo.setPlayer('missing', prefs)).rejects.toThrow(InputError)
})

it('upgrades version 2 transactionally and keeps existing library and player data', async () => {
  await db.execAsync(`
CREATE TABLE games(id TEXT PRIMARY KEY,title TEXT,url TEXT UNIQUE,coverId TEXT,category TEXT,favourite INTEGER,createdAt INTEGER,updatedAt INTEGER,lastPlayedAt INTEGER,fullscreen INTEGER,agent TEXT);
INSERT INTO games VALUES('mine','Mine','https://example.org/',NULL,'Quiz',1,1,2,3,1,'desktop');
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);
INSERT INTO settings VALUES('layout','list');
PRAGMA user_version=2;`)
  await expect(
    initialize({
      ...db,
      async execAsync(sql) {
        await db.execAsync(sql)
        if (sql.includes('blockingOverride')) throw new Error('interrupted')
      },
    }),
  ).rejects.toThrow('interrupted')
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 2,
  })
  await initialize(db)
  expect(await repo.all()).toMatchObject([
    {
      id: 'mine',
      favourite: true,
      lastPlayedAt: 3,
      blockingOverride: 'global',
      player: { fullscreen: true, agent: 'desktop' },
    },
  ])
  expect((await repo.preferences()).layout).toBe('list')
})
it('persists global switches, allowlist changes and independent overrides', async () => {
  await initialize(db)
  expect((await repo.blocking()).enabled).toBe(false)
  await repo.updateBlocking((current) => ({
    ...current,
    enabled: true,
    cosmetic: false,
    easyList: true,
    easyPrivacy: false,
    blocked: ['*.example.net'],
    network: true,
    popups: false,
    domains: ['game.example', '*.example.org'],
  }))
  await repo.updateBlocking((current) => ({
    ...current,
    domains: current.domains.slice(1),
  }))
  await repo.setOverride('wordle', 'off')
  await repo.setOverride('krillion', 'on')
  sqlite.close()
  open()
  await initialize(db)
  expect(await repo.blocking()).toEqual({
    enabled: true,
    cosmetic: false,
    easyList: true,
    easyPrivacy: false,
    blocked: ['*.example.net'],
    network: true,
    popups: false,
    domains: ['*.example.org'],
  })
  expect((await repo.byId('wordle'))?.blockingOverride).toBe('off')
  expect((await repo.byId('krillion'))?.blockingOverride).toBe('on')
  expect((await repo.setOverride('krillion', 'global')).blockingOverride).toBe(
    'global',
  )
  await expect(repo.setOverride('missing', 'on')).rejects.toThrow(InputError)
})

it('upgrades version 3 without changing saved preferences or games and rolls back a partial statistics migration', async () => {
  await db.execAsync(`
 CREATE TABLE games(id TEXT PRIMARY KEY,title TEXT,url TEXT UNIQUE,coverId TEXT,category TEXT,favourite INTEGER,createdAt INTEGER,updatedAt INTEGER,lastPlayedAt INTEGER,fullscreen INTEGER,agent TEXT,blockingOverride TEXT);
 INSERT INTO games VALUES('mine','Mine','https://example.org/',NULL,'Quiz',1,1,2,3,1,'desktop','off');
 CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);
 INSERT INTO settings VALUES('theme','system');
 PRAGMA user_version=3;`)
  await expect(
    initialize({
      ...db,
      async execAsync(sql) {
        await db.execAsync(sql)
        if (sql.includes('CREATE TABLE block_days'))
          throw new Error('interrupted')
      },
    }),
  ).rejects.toThrow('interrupted')
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 3,
  })
  await initialize(db)
  expect(await repo.byId('mine')).toMatchObject({
    blockingOverride: 'off',
    player: { agent: 'desktop', fullscreen: true },
  })
  expect((await repo.preferences()).theme).toBe('system')
  expect((await statisticsStore(db).read()).total).toBe(0)
})

it('persists batches once, rolls dates, bounds retention and keeps totals after deletion', async () => {
  await initialize(db)
  const store = statisticsStore(db)
  const batch: Batch = {
    id: 'first',
    rows: [
      { day: 100, game: 'wordle', source: 'BUNDLED', count: 3 },
      { day: 101, game: 'wordle', source: 'EASYLIST', count: 7 },
      { day: 101, game: 'krillion', source: 'EASYPRIVACY', count: 4 },
      { day: 101, game: '', source: 'CUSTOM', count: 1 },
    ],
  }
  await store.apply(batch, 0, 101)
  await store.apply(batch, 0, 101)
  expect(await store.read(101)).toMatchObject({
    total: 15,
    today: 12,
    games: [
      { game: 'wordle', count: 10 },
      { game: 'krillion', count: 4 },
    ],
  })
  expect((await store.read(102)).week.map((row) => row.count)).toEqual([
    0, 0, 0, 0, 3, 12, 0,
  ])
  await repo.remove('wordle')
  await store.apply({ id: 'second', rows: [batch.rows[0]] }, 0, 102)
  sqlite.close()
  open()
  await initialize(db)
  const reopened = statisticsStore(db)
  expect(await reopened.read(130)).toMatchObject({
    total: 18,
    today: 0,
    games: [{ game: 'krillion', count: 4 }],
  })
  expect(await db.getAllAsync('SELECT day FROM block_days')).toEqual([
    { day: 101 },
  ])
  await reopened.reset()
  await reopened.apply(batch, 0, 131)
  expect(await reopened.read(131)).toMatchObject({
    total: 0,
    today: 0,
    games: [],
    counts: [],
  })
  expect(await repo.byId('krillion')).not.toBeNull()
  await reopened.apply(batch, 1, 131)
  expect((await reopened.read(131)).total).toBe(15)
})

it('retries after an interrupted transaction or a lost native acknowledgement', async () => {
  await initialize(db)
  const batch: Batch = {
    id: 'retry',
    rows: [{ day: localDay(), game: 'wordle', source: 'CUSTOM', count: 6 }],
  }
  let fail = true
  const store = statisticsStore({
    ...db,
    async runAsync(sql, ...params) {
      const result = await db.runAsync(sql, ...params)
      if (fail && sql.includes('block_games'))
        throw new Error('storage failure')
      return result
    },
  })
  let ack = 0
  const api: CounterModule = {
    async counterBatch() {
      return ack < 2 ? batch : null
    },
    async acknowledgeBatch() {
      if (++ack === 1) throw new Error('lost ack')
    },
    async sessionCount() {
      return 0
    },
    finishSession() {},
  }
  const service = statisticsService(store, async (task) => task(), api)
  await expect(service.flush()).rejects.toThrow('storage failure')
  expect((await store.read()).total).toBe(0)
  expect(ack).toBe(0)
  fail = false
  await expect(service.flush()).rejects.toThrow('lost ack')
  expect((await service.read()).total).toBe(6)
  expect(ack).toBe(2)
  await service.reset()
  expect((await service.read()).total).toBe(0)
})

it('keeps the expanded catalog out of existing libraries and preserves saved settings and counters', async () => {
  await initialize(db)
  const entry = catalog.find((item) => item.id === 'contexto')!
  const custom = await repo.add({
    title: 'My puzzle',
    url: 'https://CONTEXTO.ME:443',
    category: 'Personal',
  })
  await repo.toggleFavourite(custom.id)
  await repo.setPlayer(custom.id, { agent: 'desktop', fullscreen: true })
  await repo.setOverride(custom.id, 'off')
  await repo.set('theme', 'light')
  await statisticsStore(db).apply(
    {
      id: 'test',
      rows: [{ day: localDay(), source: 'BUNDLED', game: custom.id, count: 9 }],
    },
    0,
  )
  await db.runAsync('UPDATE games SET coverId=NULL WHERE id=?', custom.id)
  await repo.remove('wordle')
  sqlite.close()
  open()
  await initialize(db)
  expect(await repo.all()).toHaveLength(2)
  expect(await repo.byId('wordle')).toBeNull()
  expect(await repo.byId(custom.id)).toMatchObject({
    title: 'My puzzle',
    category: 'Personal',
    favourite: true,
    cover: entry.cover,
    blockingOverride: 'off',
    player: { agent: 'desktop', fullscreen: true },
  })
  await expect(repo.add(entry)).rejects.toThrow('already')
  expect((await repo.preferences()).theme).toBe('light')
  expect((await statisticsStore(db).read()).total).toBe(9)
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 6,
  })
})
it('supports saving, deleting and restoring every new catalog entry without duplicate rows', async () => {
  await initialize(db)
  for (const entry of catalog.slice(2)) {
    const first = await repo.add(entry)
    expect(first.cover).toEqual(entry.cover)
    expect(
      await db.getFirstAsync('SELECT coverId FROM games WHERE id=?', first.id),
    ).toEqual({ coverId: entry.id })
    await expect(repo.add(entry)).rejects.toThrow('already')
    await repo.remove(first.id)
    const restored = await repo.add(entry)
    expect(restored.id).not.toBe(first.id)
    expect(restored.url).toBe(entry.url)
  }
  expect(await repo.all()).toHaveLength(14)
})

it('rolls back a populated v4 upgrade and preserves preferences, games and counters on retry', async () => {
  await initialize(db)
  await repo.add(details)
  await repo.set('theme', 'light')
  await repo.setOverride('wordle', 'off')
  await statisticsStore(db).apply(
    {
      id: 'v4',
      rows: [{ day: localDay(), source: 'BUNDLED', game: 'wordle', count: 3 }],
    },
    0,
  )
  const games = await repo.all()
  await db.execAsync(
    'DROP TABLE catalog_sources; DROP TRIGGER digest_changed; DROP TABLE digest_games; DROP TABLE reminders; PRAGMA user_version=4',
  )
  await expect(
    initialize({
      ...db,
      async execAsync(sql) {
        await db.execAsync(sql)
        if (sql.includes('CREATE TABLE reminders')) throw Error('disk')
      },
    }),
  ).rejects.toThrow('disk')
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
    user_version: 4,
  })
  await initialize(db)
  expect(await repo.all()).toEqual(games)
  expect((await repo.preferences()).theme).toBe('light')
  expect((await statisticsStore(db).read()).total).toBe(3)
})
it('edits one reminder, snoozes independently and cascades deletion', async () => {
  await initialize(db)
  const store = reminderStore(db)
  const r = { ...initial('wordle'), enabled: true }
  await expect(store.save({ ...r, id: 'missing' })).rejects.toThrow()
  await store.save(r)
  await store.save({ ...r, hour: 12 })
  expect((await store.read()).reminders).toEqual([{ ...r, hour: 12 }])
  for (const minutes of [15, 30, 60]) {
    await store.snooze(r.id, minutes, 1000)
    const state = await store.read()
    expect(requests(state, new Date(1000)).map((x) => x.trigger)).toMatchObject(
      [
        { type: 'daily', hour: 12 },
        { type: 'date', date: 1000 + 60000 * minutes },
      ],
    )
    expect(requests(state, new Date(4000000))).toHaveLength(1)
  }
  await store.remove(r.id)
  expect((await store.read()).reminders).toEqual([])
  await store.save(r)
  await repo.remove(r.id)
  expect((await store.read()).reminders).toEqual([])
})
it('restricts digest to saved daily or mixed games and disables empty digest', async () => {
  await initialize(db)
  const store = reminderStore(db)
  const r = { ...initial('digest'), enabled: true, selection: ['wordle'] }
  await store.save(r)
  const other = await repo.add(details)
  await expect(store.save({ ...r, selection: [other.id] })).rejects.toThrow()
  expect(requests(await store.read())[0].content.body).toBe('Wordle')
  await repo.remove('wordle')
  expect(requests(await store.read())).toEqual([])
})
it('keeps notification settings across reopen without rewriting games or reminders', async () => {
  await initialize(db)
  await repo.set('theme', 'light')
  const store = reminderStore(db)
  await store.save({
    ...initial('wordle'),
    hour: 18,
    minute: 30,
    enabled: true,
  })
  const before = await store.read()
  await store.configure({ clock: '12-hour', sound: false })
  await store.configure({ style: 'Minimal', vibration: false })
  sqlite.close()
  open()
  await initialize(db)
  expect(await reminderStore(db).read()).toEqual({
    ...before,
    preferences: {
      clock: '12-hour',
      sound: false,
      style: 'Minimal',
      vibration: false,
    },
  })
  expect((await repo.preferences()).theme).toBe('light')
})
