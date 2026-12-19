import type { Database } from './database'

export const sources = {
  BUNDLED: 'Bundled rules',
  EASYLIST: 'EasyList',
  EASYPRIVACY: 'EasyPrivacy',
  CUSTOM: 'Custom domains',
} as const

export type Batch = {
  id: string
  rows: {
    day: number
    game: string
    source: keyof typeof sources
    count: number
  }[]
}

export function localDay(date = new Date()) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  )
}

export async function addStatistics(db: Database) {
  await db.execAsync(`
    CREATE TABLE block_state (
      singleton INTEGER PRIMARY KEY CHECK(singleton=1),
      epoch INTEGER NOT NULL DEFAULT 0,
      lastBatch TEXT
    );
    INSERT INTO block_state(singleton) VALUES(1);
    CREATE TABLE block_sources (
      source TEXT PRIMARY KEY NOT NULL,
      count INTEGER NOT NULL CHECK(count>0)
    );
    CREATE TABLE block_days (
      day INTEGER PRIMARY KEY,
      count INTEGER NOT NULL CHECK(count>0)
    );
    CREATE TABLE block_games (
      game TEXT PRIMARY KEY NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      count INTEGER NOT NULL CHECK(count>0)
    );
  `)
}

// Calls share the LibraryProvider write queue. Only one native batch may
// be outstanding, so a single commit marker suffices across bridge retries.
export function statisticsStore(db: Database) {
  async function state() {
    const row = await db.getFirstAsync<{
      epoch: number
      lastBatch: string | null
    }>('SELECT epoch,lastBatch FROM block_state WHERE singleton=1')
    if (!row) throw new Error('Missing counter state')
    return row
  }
  async function prune(today: number) {
    await db.runAsync(
      'DELETE FROM block_days WHERE day < ? OR day > ?',
      today - 29,
      today,
    )
  }
  return {
    state,
    prune,
    async apply(batch: Batch, epoch: number, today = localDay()) {
      await db.withTransactionAsync(async () => {
        const saved = await state()
        if (saved.epoch !== epoch || saved.lastBatch === batch.id) return
        for (const { day, game, source, count } of batch.rows) {
          if (
            !Number.isSafeInteger(count) ||
            count < 1 ||
            !Number.isSafeInteger(day) ||
            !Object.prototype.hasOwnProperty.call(sources, source)
          )
            throw new Error('Invalid counter batch')
          await db.runAsync(
            'INSERT INTO block_sources VALUES(?,?) ON CONFLICT(source) DO UPDATE SET count=count+excluded.count',
            source,
            count,
          )
          if (day >= today - 29 && day <= today)
            await db.runAsync(
              'INSERT INTO block_days VALUES(?,?) ON CONFLICT(day) DO UPDATE SET count=count+excluded.count',
              day,
              count,
            )
          if (game)
            await db.runAsync(
              'INSERT INTO block_games SELECT id,? FROM games WHERE id=? ON CONFLICT(game) DO UPDATE SET count=count+excluded.count',
              count,
              game,
            )
        }
        await prune(today)
        await db.runAsync(
          'UPDATE block_state SET lastBatch=? WHERE singleton=1',
          batch.id,
        )
      })
    },
    async reset() {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          DELETE FROM block_sources;
          DELETE FROM block_games;
          DELETE FROM block_days;
          UPDATE block_state SET epoch=epoch+1,lastBatch=NULL WHERE singleton=1;
        `)
      })
    },
    async read(today = localDay()) {
      await prune(today)
      const counts = await db.getAllAsync<{
        source: keyof typeof sources
        count: number
      }>('SELECT source,count FROM block_sources ORDER BY count DESC')
      const games = await db.getAllAsync<{
        game: string
        title: string
        count: number
      }>(
        'SELECT game,title,count FROM block_games JOIN games ON games.id=game ORDER BY count DESC,title',
      )
      const days = await db.getAllAsync<{ day: number; count: number }>(
        'SELECT day,count FROM block_days WHERE day>=?',
        today - 6,
      )
      const week = Array.from({ length: 7 }, (_, i) => {
        const day = today - 6 + i
        return { day, count: days.find((item) => item.day === day)?.count ?? 0 }
      })
      return {
        counts,
        games,
        week,
        today: week[6].count,
        total: counts.reduce((n, row) => n + row.count, 0),
      }
    },
  }
}
export type Statistics = Awaited<
  ReturnType<ReturnType<typeof statisticsStore>['read']>
>
