import {
  parsePreferences,
  type Preferences,
} from '../features/reminders/preferences'
import { eligible, validate, type Reminder } from '../features/reminders/model'
import type { Database } from './database'
import { repository } from './repository'

export async function addReminders(db: Database) {
  await db.execAsync(`
 CREATE TABLE reminders(
 id TEXT PRIMARY KEY NOT NULL,
 gameId TEXT UNIQUE REFERENCES games(id) ON DELETE CASCADE,
 enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
 hour INTEGER NOT NULL CHECK(hour BETWEEN 0 AND 23),
 minute INTEGER NOT NULL CHECK(minute BETWEEN 0 AND 59),
 kind TEXT NOT NULL CHECK(kind IN ('daily','weekly','custom')),
 days TEXT NOT NULL,
 snooze INTEGER,
 createdAt INTEGER NOT NULL DEFAULT(unixepoch()),
 updatedAt INTEGER NOT NULL DEFAULT(unixepoch()),
 CHECK((gameId IS NULL AND id='digest') OR (gameId IS NOT NULL AND id=gameId AND id!='digest'))
 );
 CREATE TABLE digest_games(
 gameId TEXT PRIMARY KEY NOT NULL REFERENCES games(id) ON DELETE CASCADE,
 reminder TEXT NOT NULL DEFAULT 'digest' REFERENCES reminders(id) ON DELETE CASCADE
 );
 CREATE TRIGGER digest_changed AFTER UPDATE OF url ON games WHEN NEW.url<>OLD.url
 BEGIN DELETE FROM digest_games WHERE gameId=OLD.id; END;
 CREATE TRIGGER digest_empty AFTER DELETE ON digest_games WHEN NOT EXISTS(SELECT 1 FROM digest_games)
 BEGIN UPDATE reminders SET enabled=0, updatedAt=unixepoch() WHERE id='digest'; END;
 `)
}
type Row = Omit<Reminder, 'days' | 'enabled' | 'selection'> & {
  days: string
  enabled: number
}
export function reminderStore(db: Database) {
  const repo = repository(db)
  async function preferences() {
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM settings WHERE key='notifications'",
    )
    return parsePreferences(row?.value)
  }
  return {
    async configure(patch: Partial<Preferences>) {
      const current = await preferences()
      await db.runAsync(
        "INSERT INTO settings(key,value) VALUES('notifications',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        JSON.stringify({ ...current, ...patch }),
      )
    },
    async read() {
      const games = await repo.all()
      const rows = await db.getAllAsync<Row>(
        'SELECT id,enabled,hour,minute,kind,days,snooze FROM reminders ORDER BY createdAt,id',
      )
      const selected = await db.getAllAsync<{ gameId: string }>(
        'SELECT gameId FROM digest_games',
      )
      const reminders = rows.map((row) => {
        const selection =
          row.id === 'digest'
            ? games
                .filter(
                  (g) => eligible(g) && selected.some((s) => s.gameId === g.id),
                )
                .map((g) => g.id)
            : []
        const r: Reminder = {
          ...row,
          enabled: !!row.enabled && (row.id !== 'digest' || !!selection.length),
          days: JSON.parse(row.days),
          selection,
        }
        validate(r)
        return r
      })
      return { games, reminders, preferences: await preferences() }
    },
    async save(r: Reminder) {
      validate(r)
      const digest = r.id === 'digest'
      await db.withTransactionAsync(async () => {
        if (digest) {
          const games = await repo.all()
          if (
            r.selection.some(
              (id) => !games.some((g) => g.id === id && eligible(g)),
            )
          )
            throw Error('Invalid digest selection')
          await db.runAsync('DELETE FROM digest_games')
        }
        await db.runAsync(
          `INSERT INTO reminders(id,gameId,enabled,hour,minute,kind,days,snooze) VALUES(?,?,?,?,?,?,?,NULL)
 ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled,hour=excluded.hour,minute=excluded.minute,kind=excluded.kind,days=excluded.days,snooze=NULL,updatedAt=unixepoch()`,
          r.id,
          digest ? null : r.id,
          Number(r.enabled),
          r.hour,
          r.minute,
          r.kind,
          JSON.stringify(r.days),
        )
        if (digest)
          for (const id of r.selection)
            await db.runAsync('INSERT INTO digest_games(gameId) VALUES(?)', id)
      })
    },
    async remove(id: string) {
      await db.runAsync('DELETE FROM reminders WHERE id=?', id)
    },
    async snooze(id: string, minutes: number, now = Date.now()) {
      if (![15, 30, 60].includes(minutes)) throw Error('Invalid snooze')
      await db.runAsync(
        'UPDATE reminders SET snooze=?,updatedAt=unixepoch() WHERE gameId=? AND enabled=1',
        now + minutes * 60000,
        id,
      )
    },
  }
}
