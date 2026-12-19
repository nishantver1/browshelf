import {
  channelId as channelFor,
  defaults,
  delivery,
  message,
  type Preferences,
} from './preferences'
import type { Game } from '../library/library'
import type { Reminder } from './model'

export type Snapshot = {
  preferences?: Preferences
  games: Game[]
  reminders: Reminder[]
}
export type Request = {
  identifier: string
  content: {
    sound: boolean
    vibrate?: number[]
    title: string
    body: string
    categoryIdentifier?: string
    data: { reminder: string }
  }
  trigger: { channelId: string } & (
    | {
        type: 'daily' | 'weekly'
        hour: number
        minute: number
        weekday?: number
      }
    | { type: 'date'; date: number }
    | { type?: never }
  )
}
export type Scheduler = {
  getAllScheduledNotificationsAsync(): Promise<{ identifier: string }[]>
  cancelScheduledNotificationAsync(id: string): Promise<void>
  scheduleNotificationAsync(request: Request): Promise<string>
}

const prefix = 'browshelf:'
export function requests(
  { games, reminders, preferences = defaults }: Snapshot,
  now = new Date(),
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const channelId = channelFor(preferences)
  const result: Request[] = []
  const byId = new Map(games.map((g) => [g.id, g]))
  for (const r of reminders) {
    if (!r.enabled) continue
    const game = byId.get(r.id)
    if (!game && r.id !== 'digest') continue
    const selection = game ? undefined : new Set(r.selection)
    const body = selection
      ? games
          .filter((g) => selection.has(g.id))
          .map((g) => g.title)
          .join(', ')
      : ''
    if (!game && !body) continue
    const content = {
      ...message(preferences, game?.title ?? body, game ? 'game' : 'digest'),
      ...delivery(preferences),
      categoryIdentifier: game ? 'play' : undefined,
      data: { reminder: r.id },
    }
    // Include schedule and copy revisions in native IDs so stale entries are recognizable after a crash.
    let revision = 0
    for (const char of JSON.stringify(content))
      revision = (Math.imul(revision, 31) + char.charCodeAt(0)) | 0
    const base =
      prefix +
      r.id +
      ':' +
      channelId +
      ':' +
      preferences.style +
      ':' +
      revision +
      ':'
    const { hour, minute } = r
    for (const day of r.kind === 'daily' ? [null] : r.days) {
      result.push({
        identifier: [
          base,
          zone,
          now.getTimezoneOffset(),
          hour,
          minute,
          day,
        ].join(':'),
        content,
        trigger: {
          channelId,
          hour,
          minute,
          ...(day === null
            ? { type: 'daily' as const }
            : { type: 'weekly' as const, weekday: day + 1 }),
        },
      })
    }
    if (game && r.snooze && r.snooze > now.getTime())
      result.push({
        identifier: base + 'once:' + r.snooze,
        content: { ...content, ...message(preferences, game.title, 'snooze') },
        trigger: { type: 'date', channelId, date: r.snooze },
      })
  }
  return result
}
// SQLite commits first. A crash or failed bridge call leaves a replayable diff.
export async function reconcile(
  api: Scheduler,
  state: Snapshot,
  allowed: boolean,
) {
  const wanted = new Map(
    (allowed ? requests(state) : []).map((r) => [r.identifier, r]),
  )
  const pending = await api.getAllScheduledNotificationsAsync()
  const counts = new Map<string, number>()
  for (const { identifier: id } of pending)
    if (id.startsWith(prefix)) counts.set(id, (counts.get(id) ?? 0) + 1)
  let failed = false
  for (const [id, count] of counts) {
    if (count === 1 && wanted.has(id)) wanted.delete(id)
    else
      try {
        await api.cancelScheduledNotificationAsync(id)
      } catch {
        failed = true
      }
  }
  if (failed) throw Error('Could not cancel old schedules')
  for (const request of wanted.values()) {
    try {
      await api.scheduleNotificationAsync(request)
    } catch {
      failed = true
    }
  }
  if (failed) throw Error('Could not schedule all reminders')
}
