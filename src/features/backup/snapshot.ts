import { expo } from '../../../app.json'
import type { Database } from '../../database/database'
import { reminderStore } from '../../database/reminders'
import { repository } from '../../database/repository'
import { localDay } from '../../database/statistics'
import { parseBackup, sections, selected, type Section } from './format'

export async function snapshot(
  db: Database,
  keys: readonly Section[] = sections.filter((k) => k !== 'statistics'),
) {
  const include = selected(keys)
  const repo = repository(db)
  const data: Record<string, unknown> = {
    formatVersion: 1,
    createdAt: new Date().toISOString(),
    appVersion: expo.version,
  }
  const refs = new Set<string>()
  if (include.has('notifications') || include.has('reminders')) {
    const { reminders, preferences } = await reminderStore(db).read()
    if (include.has('notifications')) data.notifications = preferences
    if (include.has('reminders'))
      data.reminders = reminders.map(
        ({ id, enabled, hour, minute, kind, days, selection }) => {
          if (id !== 'digest') refs.add(id)
          selection.forEach((key) => refs.add(key))
          return { id, enabled, hour, minute, kind, days, selection }
        },
      )
  }
  if (include.has('statistics')) {
    const today = localDay()
    const games = await db.getAllAsync<{ game: string; count: number }>(
      'SELECT game,count FROM block_games ORDER BY game',
    )
    games.forEach((row) => refs.add(row.game))
    data.statistics = {
      games,
      sources: await db.getAllAsync(
        'SELECT source,count FROM block_sources ORDER BY source',
      ),
      days: await db.getAllAsync(
        'SELECT day,count FROM block_days WHERE day BETWEEN ? AND ? ORDER BY day',
        today - 29,
        today,
      ),
    }
  }
  if (include.has('games') || refs.size) {
    const games = await repo.all()
    if (include.has('games'))
      data.games = games.map(
        ({
          id,
          title,
          url,
          category,
          favourite,
          blockingOverride,
          player,
        }) => ({
          id,
          title,
          url,
          category,
          favourite,
          blockingOverride,
          fullscreen: player.fullscreen,
          agent: player.agent,
        }),
      )
    else
      data.links = games
        .filter((g) => refs.has(g.id))
        .map(({ id, url }) => ({ id, url }))
  }
  if (include.has('blocking')) data.blocking = await repo.blocking()
  if (include.has('theme') || include.has('layout')) {
    const prefs = await repo.preferences()
    if (include.has('theme')) data.theme = prefs.theme
    if (include.has('layout')) data.layout = prefs.layout
  }
  if (include.has('catalogs')) {
    const rows = await db.getAllAsync<{
      id: string
      url: string
      enabled: number
    }>('SELECT id,url,enabled FROM catalog_sources ORDER BY id')
    data.catalogs = rows.map((r) => ({ ...r, enabled: !!r.enabled }))
  }
  return JSON.stringify(parseBackup(JSON.stringify(data)))
}
