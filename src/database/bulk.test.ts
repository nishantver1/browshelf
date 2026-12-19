import { afterEach, beforeEach, expect, it, jest } from '@jest/globals'
import { DatabaseSync } from 'node:sqlite'
import { adapter } from './testAdapter'
import { initialize } from './database'
import { repository } from './repository'
import { reminderStore } from './reminders'
import { reconcile, type Scheduler } from '../features/reminders/scheduler'

let sqlite: DatabaseSync
let db: ReturnType<typeof adapter>
let repo: ReturnType<typeof repository>
let ids: string[]
beforeEach(async () => {
  sqlite = new DatabaseSync(':memory:')
  db = adapter(sqlite)
  await initialize(db)
  repo = repository(db)
  ids = (await repo.all()).map((g) => g.id)
})
afterEach(() => sqlite.close())
it('sets favourites in either direction and changes categories without replacing IDs', async () => {
  const tx = jest.spyOn(db, 'withTransactionAsync')
  for (const value of [true, false]) {
    expect(
      await repo.bulk([...ids, ids[0]], { kind: 'favourite', value }),
    ).toMatchObject({ affected: 2, skipped: 0 })
    expect((await repo.all()).every((g) => g.favourite === value)).toBe(true)
  }
  await repo.bulk(ids, { kind: 'category', value: "  Fan's picks  " })
  expect((await repo.all()).map((g) => [g.id, g.category])).toEqual(
    ids.map((id) => [id, "Fan's picks"]),
  )
  expect(tx).toHaveBeenCalledTimes(3)
})
it('rejects empty selections and invalid categories', async () => {
  const original = await repo.all()
  await expect(repo.bulk([], { kind: 'delete' })).rejects.toThrow()
  for (const value of ['  ', 'a'.repeat(101)])
    await expect(repo.bulk(ids, { kind: 'category', value })).rejects.toThrow()
  expect(await repo.all()).toEqual(original)
})
it('rolls back earlier chunks on a later SQL failure', async () => {
  for (let i = 0; i < 401; i++)
    sqlite
      .prepare('INSERT INTO games(id,title,url) VALUES(?,?,?)')
      .run('g' + i, 'Test', 'https://example.org/' + i)
  const original = await repo.all()
  sqlite.exec(
    "CREATE TRIGGER stop BEFORE DELETE ON games WHEN OLD.id='g400' BEGIN SELECT RAISE(ABORT,'stop'); END",
  )
  await expect(
    repo.bulk(
      original.map((g) => g.id),
      { kind: 'delete' },
    ),
  ).rejects.toThrow('stop')
  expect(await repo.all()).toEqual(original)
})
it('skips missing schedules, preserves times and cancels snoozes on disable', async () => {
  const store = reminderStore(db)
  expect(await repo.bulk(ids, { kind: 'reminder', value: true })).toMatchObject(
    {
      affected: 0,
      skipped: 2,
    },
  )
  await store.save({
    id: ids[0],
    hour: 8,
    minute: 32,
    kind: 'daily',
    days: [],
    selection: [],
    enabled: false,
    snooze: null,
  })
  for (const value of [true, false]) {
    expect(await repo.bulk(ids, { kind: 'reminder', value })).toMatchObject({
      affected: 1,
      skipped: 1,
    })
    expect((await store.read()).reminders).toEqual([
      expect.objectContaining({
        enabled: value,
        id: ids[0],
        hour: 8,
        minute: 32,
        snooze: null,
      }),
    ])
    if (value) await store.snooze(ids[0], 15)
  }
})
it('deletes dependent rows, keeps aggregate statistics and reconciles after commit', async () => {
  const store = reminderStore(db)
  await store.save({
    id: ids[0],
    hour: 9,
    minute: 0,
    kind: 'daily',
    days: [],
    selection: [],
    enabled: true,
    snooze: null,
  })
  await store.snooze(ids[0], 15)
  sqlite.prepare('INSERT INTO block_games VALUES(?,7)').run(ids[0])
  sqlite.exec(
    "INSERT INTO block_sources VALUES('CUSTOM',7); INSERT INTO block_days VALUES(1,7)",
  )
  const pending = new Set(['other'])
  const api: Scheduler = {
    getAllScheduledNotificationsAsync: async () =>
      [...pending].map((identifier) => ({ identifier })),
    scheduleNotificationAsync: async ({ identifier }) => {
      pending.add(identifier)
      return identifier
    },
    cancelScheduledNotificationAsync: async (id) => {
      expect(sqlite.isTransaction).toBe(false)
      pending.delete(id)
    },
  }
  await reconcile(api, await store.read(), true)
  expect(pending.size).toBe(3)
  await repo.bulk(ids, { kind: 'delete' })
  const state = await store.read()
  expect(state.games).toEqual([])
  expect(state.reminders).toEqual([])
  await reconcile(api, state, true)
  expect([...pending]).toEqual(['other'])
  expect(sqlite.prepare('SELECT * FROM block_games').all()).toEqual([])
  for (const table of ['block_sources', 'block_days'])
    expect(sqlite.prepare('SELECT count FROM ' + table).get()).toEqual({
      count: 7,
    })
})
