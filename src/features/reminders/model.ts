import { timeLabel } from './preferences'
import { catalogByUrl } from '../catalog/catalog'
import { hasDailyPuzzle } from '../catalog/discovery'
import type { Game } from '../library/library'

export const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export type Reminder = {
  id: string
  enabled: boolean
  hour: number
  minute: number
  kind: 'daily' | 'weekly' | 'custom'
  days: number[]
  selection: string[]
  snooze: number | null
}
export function initial(id: string): Reminder {
  return {
    id,
    enabled: false,
    hour: 9,
    minute: 0,
    kind: 'daily',
    days: [],
    selection: [],
    snooze: null,
  }
}
export function eligible(game: Game) {
  const entry = catalogByUrl.get(game.url)
  return !!entry && hasDailyPuzzle(entry)
}
export function validate(r: Reminder) {
  const within = (n: number, max: number) =>
    Number.isInteger(n) && n >= 0 && n < max
  if (!within(r.hour, 24) || !within(r.minute, 60))
    throw Error('Enter a valid 24-hour time.')
  if (
    !['daily', 'weekly', 'custom'].includes(r.kind) ||
    !r.days.every((d) => within(d, 7)) ||
    new Set(r.days).size !== r.days.length ||
    (r.kind === 'daily'
      ? r.days.length !== 0
      : r.kind === 'weekly'
        ? r.days.length !== 1
        : !r.days.length)
  )
    throw Error('Choose the days for this reminder.')
  if (
    r.id === 'digest' &&
    (r.kind !== 'daily' || (r.enabled && !r.selection.length))
  )
    throw Error('Select at least one daily game.')
}
export function describe(r: Reminder, twelve = false) {
  return (
    timeLabel(r.hour, r.minute, twelve) +
    ' · ' +
    (r.kind === 'daily' ? 'Daily' : r.days.map((d) => days[d]).join(', '))
  )
}
export function nextTime(r: Reminder, now = new Date()) {
  for (let i = 0; i <= 7; i++) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + i,
      r.hour,
      r.minute,
    )
    if (date > now && (r.kind === 'daily' || r.days.includes(date.getDay())))
      return date
  }
}
