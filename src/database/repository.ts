import { applyBulk, type BulkAction } from './bulk'
import {
  readSettings,
  type BlockingSettings,
  type Override,
} from '../features/blocking/preferences'
import type { Game, LibraryLayout } from '../features/library/library'
import type { ThemeMode } from '../theme/tokens'
import { websiteUrl } from '../shared/websiteUrl'
import { catalog, catalogByUrl } from '../features/catalog/catalog'
import type { Database } from './database'

export type Details = Pick<Game, 'title' | 'url' | 'category'>
export type PlayerPreferences = {
  fullscreen: boolean
  agent: 'mobile' | 'desktop'
}
export type StoredGame = Game & {
  blockingOverride: Override
  player: PlayerPreferences
  createdAt: number
  updatedAt: number
  lastPlayedAt: number | null
}
type Row = Omit<StoredGame, 'cover' | 'favourite' | 'player'> & {
  fullscreen: number
  agent: PlayerPreferences['agent']
  coverId: string | null
  favourite: number
}
function decode({
  coverId,
  favourite,
  fullscreen,
  agent,
  ...game
}: Row): StoredGame {
  return {
    ...game,
    player: { fullscreen: !!fullscreen, agent },
    favourite: !!favourite,
    // Older custom saves may predate their catalog cover.
    cover: (
      catalog.find((entry) => entry.id === coverId) ??
      catalogByUrl.get(game.url)
    )?.cover,
  }
}
export class InputError extends Error {}
type Preferences = { theme: ThemeMode; layout: LibraryLayout }

export function repository(db: Database) {
  async function write(sql: string, ...params: (string | number | null)[]) {
    try {
      const row = await db.getFirstAsync<Row>(sql, ...params)
      if (!row) throw new InputError('This game is no longer in your library.')
      return decode(row)
    } catch (error) {
      if (String(error).includes('UNIQUE constraint failed: games.url'))
        throw new InputError('This website is already in your library.')
      throw error
    }
  }
  function save(details: Details, id?: string) {
    const title = details.title.trim(),
      category = details.category.trim(),
      url = websiteUrl(details.url)
    if (!title || title.length > 100)
      throw new InputError('Enter a game name of up to 100 characters.')
    if (!category || category.length > 100)
      throw new InputError('Enter a category of up to 100 characters.')
    if (!url)
      throw new InputError(
        'Enter a valid URL beginning with https:// or http://.',
      )
    const cover = catalogByUrl.get(url)?.id ?? null
    return id === undefined
      ? write(
          'INSERT INTO games(title,url,category,coverId) VALUES(?,?,?,?) RETURNING *',
          title,
          url,
          category,
          cover,
        )
      : write(
          'UPDATE games SET title=?,url=?,category=?,coverId=?,updatedAt=unixepoch() WHERE id=? RETURNING *',
          title,
          url,
          category,
          cover,
          id,
        )
  }
  async function blocking() {
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM settings WHERE key=?',
      'blocking',
    )
    return readSettings(row?.value ?? null)
  }
  async function writeSetting(key: string, value: string) {
    await db.runAsync(
      'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      key,
      value,
    )
  }
  return {
    blocking,
    async updateBlocking(
      change: (current: BlockingSettings) => BlockingSettings,
    ) {
      const next = change(await blocking())
      await writeSetting('blocking', JSON.stringify(next))
      return next
    },
    setOverride(id: string, value: Override) {
      return write(
        'UPDATE games SET blockingOverride=?,updatedAt=unixepoch() WHERE id=? RETURNING *',
        value,
        id,
      )
    },
    async all() {
      return (
        await db.getAllAsync<Row>(
          'SELECT * FROM games ORDER BY createdAt,rowid',
        )
      ).map(decode)
    },
    async byId(id: string) {
      const row = await db.getFirstAsync<Row>(
        'SELECT * FROM games WHERE id=?',
        id,
      )
      return row && decode(row)
    },
    async add(details: Details) {
      return save(details)
    },
    async update(id: string, details: Details) {
      return save(details, id)
    },
    bulk: (ids: readonly string[], action: BulkAction) =>
      applyBulk(db, ids, action),
    async remove(id: string) {
      await db.runAsync('DELETE FROM games WHERE id=?', id)
    },
    toggleFavourite(id: string) {
      return write(
        'UPDATE games SET favourite=1-favourite,updatedAt=unixepoch() WHERE id=? RETURNING *',
        id,
      )
    },
    setPlayer(id: string, preferences: PlayerPreferences) {
      return write(
        'UPDATE games SET fullscreen=?,agent=?,updatedAt=unixepoch() WHERE id=? RETURNING *',
        Number(preferences.fullscreen),
        preferences.agent,
        id,
      )
    },
    played(id: string) {
      return write(
        'UPDATE games SET lastPlayedAt=unixepoch(),updatedAt=unixepoch() WHERE id=? RETURNING *',
        id,
      )
    },
    async preferences(): Promise<Preferences> {
      const rows = await db.getAllAsync<{ key: string; value: string }>(
        'SELECT key,value FROM settings',
      )
      const theme = rows.find((item) => item.key === 'theme')?.value
      return {
        theme: theme === 'system' || theme === 'light' ? theme : 'dark',
        layout: rows.some(
          (item) => item.key === 'layout' && item.value === 'list',
        )
          ? 'list'
          : 'grid',
      }
    },
    async set<K extends keyof Preferences>(key: K, value: Preferences[K]) {
      await writeSetting(key, value)
    },
  }
}
