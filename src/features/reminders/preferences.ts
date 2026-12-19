export const styles = ['Friendly', 'Simple', 'Minimal'] as const
export const clocks = ['Follow system', '12-hour', '24-hour'] as const
export type Preferences = {
  sound: boolean
  vibration: boolean
  style: (typeof styles)[number]
  clock: (typeof clocks)[number]
}
export const defaults: Preferences = {
  sound: true,
  vibration: true,
  style: 'Friendly',
  clock: 'Follow system',
}
export function parsePreferences(value?: string): Preferences {
  try {
    const p = JSON.parse(value ?? '{}')
    return {
      sound: typeof p.sound === 'boolean' ? p.sound : true,
      vibration: typeof p.vibration === 'boolean' ? p.vibration : true,
      style: styles.includes(p.style) ? p.style : defaults.style,
      clock: clocks.includes(p.clock) ? p.clock : defaults.clock,
    }
  } catch {
    return defaults
  }
}
export function timeLabel(hour: number, minute: number, twelve: boolean) {
  const h = twelve ? hour % 12 || 12 : String(hour).padStart(2, '0')
  return (
    h +
    ':' +
    String(minute).padStart(2, '0') +
    (twelve ? (hour < 12 ? ' AM' : ' PM') : '')
  )
}
export function storageHour(hour: number, pm: boolean) {
  if (!Number.isInteger(hour) || hour < 1 || hour > 12)
    throw Error('Use an hour from 1 to 12.')
  return (hour % 12) + (pm ? 12 : 0)
}
export function channelId(p: Preferences) {
  return (
    'game-reminders-v2-' +
    (p.sound ? 'sound' : 'quiet') +
    (p.vibration ? '-vibrate' : '')
  )
}
export function message(
  p: Preferences,
  name: string,
  kind: 'game' | 'test' | 'snooze' | 'digest' = 'game',
) {
  const game = name.trim() || 'BrowShelf'
  const friendly = p.style === 'Friendly',
    minimal = p.style === 'Minimal'
  if (kind === 'digest')
    return {
      title: friendly
        ? 'Your daily games are ready!'
        : minimal
          ? 'Daily games'
          : 'Daily game digest',
      body: game,
    }
  if (kind === 'test')
    return {
      title: 'BrowShelf test',
      body: friendly
        ? 'Your game reminders are ready!'
        : minimal
          ? 'Test received.'
          : 'This is a test notification.',
    }
  if (kind === 'snooze')
    return {
      title: friendly
        ? 'Ready for ' + game + '?'
        : minimal
          ? game
          : game + ' reminder',
      body: minimal ? 'Snooze ended.' : 'Your snoozed reminder is back.',
    }
  return friendly
    ? {
        title: 'Time to play ' + game + '!',
        body: 'Your daily puzzle is waiting for you.',
      }
    : minimal
      ? { title: game, body: 'Time to play.' }
      : { title: game + ' reminder', body: 'Your scheduled game reminder.' }
}
export function delivery(p: Preferences) {
  return {
    sound: p.sound,
    ...(p.vibration ? { vibrate: [0, 250, 120, 250] } : {}),
  }
}
