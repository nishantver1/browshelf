import type { Snapshot } from './scheduler'
export type Response = {
  actionIdentifier: string
  notification: {
    date: number
    request: { identifier: string; content: { data?: { reminder?: unknown } } }
  }
}
export function responseHandler(defaultAction: string) {
  const handled = new Set<string>()
  return (response: Response, state: Snapshot) => {
    const request = response?.notification?.request
    const id = request?.content?.data?.reminder
    if (
      typeof id !== 'string' ||
      typeof request.identifier !== 'string' ||
      !request.identifier.startsWith('browshelf:' + id + ':') ||
      !Number.isFinite(response.notification.date)
    )
      return
    const key = request.identifier + '@' + response.notification.date
    if (handled.has(key)) return
    const action = response.actionIdentifier
    if (![defaultAction, 'play', 'snooze'].includes(action)) return
    handled.add(key)
    if (handled.size > 128) handled.delete(handled.values().next().value!)
    if (id === 'digest')
      return action === defaultAction &&
        state.reminders.some(
          (r) => r.id === 'digest' && r.enabled && r.selection.length > 0,
        )
        ? { type: 'library' as const }
        : undefined
    const game = state.games.find((g) => g.id === id)
    if (!game || !state.reminders.some((r) => r.id === id && r.enabled)) return
    return {
      type: action === 'snooze' ? ('snooze' as const) : ('play' as const),
      game,
    }
  }
}
