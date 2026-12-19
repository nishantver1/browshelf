import { addCatalogs } from '../features/catalogs/repository'
import { addReminders } from './reminders'
import { addStatistics } from './statistics'
import { starterGames } from '../features/catalog/catalog'

type Value = string | number | null
export interface Database {
  execAsync(sql: string): Promise<void>
  runAsync(sql: string, ...params: Value[]): Promise<{ changes: number }>
  getFirstAsync<T>(sql: string, ...params: Value[]): Promise<T | null>
  getAllAsync<T>(sql: string, ...params: Value[]): Promise<T[]>
  withTransactionAsync(task: () => Promise<void>): Promise<void>
}

async function createLibrary(db: Database) {
  await db.execAsync(`
CREATE TABLE games (
 id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 100),
 url TEXT NOT NULL UNIQUE CHECK(url LIKE 'https://_%' OR url LIKE 'http://_%'),
 coverId TEXT,
 category TEXT NOT NULL DEFAULT 'Custom websites' CHECK(length(trim(category)) BETWEEN 1 AND 100),
 favourite INTEGER NOT NULL DEFAULT 0 CHECK(favourite IN (0,1)),
 createdAt INTEGER NOT NULL DEFAULT (unixepoch()),
 updatedAt INTEGER NOT NULL DEFAULT (unixepoch()),
 lastPlayedAt INTEGER
);
CREATE INDEX games_added ON games(createdAt);
CREATE TABLE settings (
 key TEXT PRIMARY KEY NOT NULL,
 value TEXT NOT NULL
);`)
  for (const game of starterGames) {
    await db.runAsync(
      'INSERT INTO games(id,title,url,coverId,category,favourite) VALUES(?,?,?,?,?,?)',
      game.id,
      game.title,
      game.url,
      game.id,
      game.category,
      Number(!!game.favourite),
    )
  }
}

async function addPlayerPreferences(db: Database) {
  await db.execAsync(`
 ALTER TABLE games ADD COLUMN fullscreen INTEGER NOT NULL DEFAULT 0 CHECK(fullscreen IN (0,1));
 ALTER TABLE games ADD COLUMN agent TEXT NOT NULL DEFAULT 'mobile' CHECK(agent IN ('mobile','desktop'));
 `)
}

async function addBlockingOverride(db: Database) {
  await db.execAsync(
    "ALTER TABLE games ADD COLUMN blockingOverride TEXT NOT NULL DEFAULT 'global' CHECK(blockingOverride IN ('global','on','off'))",
  )
}
const migrations = [
  createLibrary,
  addPlayerPreferences,
  addBlockingOverride,
  addStatistics,
  addReminders,
  addCatalogs,
]
export async function initialize(db: Database) {
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ user_version: number }>(
      'PRAGMA user_version',
    )
    if (!row || row.user_version > migrations.length)
      throw new Error('Unsupported database version')
    for (let index = row.user_version; index < migrations.length; index++) {
      await migrations[index](db)
      await db.execAsync(`PRAGMA user_version = ${index + 1}`)
    }
  })
}

let opening: Promise<Database> | undefined
type Connection = Database & { closeAsync(): Promise<void> }
type SQLiteModule = { openDatabaseAsync(name: string): Promise<Connection> }
async function connect() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Load native code only inside the app startup handler.
  const sqlite: SQLiteModule = require('expo-sqlite')
  const db = await sqlite.openDatabaseAsync('browshelf.db')
  try {
    await initialize(db)
    return db
  } catch (error) {
    await db.closeAsync()
    throw error
  }
}
export function openLibrary() {
  return (opening ??= connect().catch((error) => {
    opening = undefined
    throw error
  }))
}
