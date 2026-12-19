import {
  channelId,
  defaults,
  message,
  styles,
  timeLabel,
  storageHour,
} from './preferences'
import { it, expect, jest } from '@jest/globals'
import { starterGames } from '../catalog/catalog'
import { initial, nextTime, validate } from './model'
import { requests, reconcile, type Scheduler } from './scheduler'
import { responseHandler } from './responses'
import { permission, type Notifications } from './notifications'

jest.mock('react-native', () => ({ Platform: { OS: 'android', Version: 34 } }))
jest.mock('expo', () => ({ isRunningInExpoGo: () => true }))
const reminder = { ...initial('wordle'), enabled: true }
const state = { games: [starterGames[0]], reminders: [reminder] }
it('only requests permission on enable and respects denial', async () => {
  const denied = { granted: false, status: 'denied', canAskAgain: true }
  const request = jest.fn(async () => denied)
  const api = {
    AndroidImportance: { NONE: 2, HIGH: 6, DEFAULT: 5 },
    setNotificationChannelAsync: async () => {},
    getNotificationChannelAsync: async () => ({ importance: 3 }),
    getPermissionsAsync: async () => denied,
    requestPermissionsAsync: request,
  } as unknown as Notifications
  expect(await permission(api)).toBe('Permission denied')
  expect(request).not.toHaveBeenCalled()
  expect(await permission(api, true)).toBe('Permission denied')
  expect(request).toHaveBeenCalledTimes(1)
})
it('uses calendar days and changes identifiers with timezone', () => {
  const weekly = { ...reminder, kind: 'weekly' as const, days: [0] }
  expect(requests({ ...state, reminders: [weekly] })[0].trigger).toMatchObject({
    type: 'weekly',
    weekday: 1,
  })
  expect(
    requests({
      ...state,
      reminders: [{ ...weekly, kind: 'custom', days: [1, 6] }],
    }).map((x) => x.trigger),
  ).toMatchObject([{ weekday: 2 }, { weekday: 7 }])
  const now = new Date(2026, 2, 7, 12)
  expect(nextTime(weekly, now)).toEqual(new Date(2026, 2, 8, 9))
  expect(requests(state, now, 'UTC')[0].identifier).not.toBe(
    requests(state, now, 'Asia/Kolkata')[0].identifier,
  )
})
it('rejects invalid time and weekdays', () => {
  for (const patch of [
    { hour: 24 },
    { minute: -1 },
    { kind: 'weekly' as const, days: [7] },
    { kind: 'custom' as const, days: [] },
    { kind: 'custom' as const, days: [1, 1] },
  ])
    expect(() => validate({ ...reminder, ...patch })).toThrow()
})
it('repairs partial failures, duplicates, revoked permission and deleted games', async () => {
  let ids = ['other', 'browshelf:old']
  let fail = true
  const api: Scheduler = {
    async getAllScheduledNotificationsAsync() {
      return ids.map((identifier) => ({ identifier }))
    },
    async cancelScheduledNotificationAsync(id) {
      ids = ids.filter((i) => i !== id)
    },
    async scheduleNotificationAsync(r) {
      if (fail) throw Error()
      ids.push(r.identifier)
      return r.identifier
    },
  }
  await expect(reconcile(api, state, true)).rejects.toThrow()
  fail = false
  await reconcile(api, state, true)
  ids.push(ids[1])
  await reconcile(api, state, true)
  await reconcile(api, state, true)
  expect(ids).toHaveLength(2)
  await reconcile(api, state, false)
  expect(ids).toEqual(['other'])
  await reconcile(api, state, true)
  await reconcile(api, { games: [], reminders: [] }, true)
  expect(ids).toEqual(['other'])
})
it('routes cold and live responses once using only the saved game', () => {
  const route = responseHandler('tap')
  const response = {
    actionIdentifier: 'tap',
    notification: {
      date: 123,
      request: {
        identifier: 'browshelf:wordle:1',
        content: { data: { reminder: 'wordle', url: 'javascript:bad' } },
      },
    },
  }
  expect(route(response, state)).toEqual({
    type: 'play',
    game: starterGames[0],
  })
  expect(route(response, state)).toBeUndefined()
  expect(
    responseHandler('tap')(response, { ...state, games: [] }),
  ).toBeUndefined()
  response.notification.date++
  expect(route({ ...response, actionIdentifier: 'snooze' }, state)?.type).toBe(
    'snooze',
  )
  response.notification.request.content.data.reminder = 'https://bad.example'
  expect(responseHandler('tap')(response, state)).toBeUndefined()
})
it('builds dynamic game text, digest, test and snooze copy in all styles', () => {
  expect(
    styles.map((style) => message({ ...defaults, style }, 'Wordle')),
  ).toEqual([
    {
      title: 'Time to play Wordle!',
      body: 'Your daily puzzle is waiting for you.',
    },
    { title: 'Wordle reminder', body: 'Your scheduled game reminder.' },
    { title: 'Wordle', body: 'Time to play.' },
  ])
  for (const style of styles) {
    const p = { ...defaults, style }
    const list = requests({
      preferences: p,
      games: [{ ...starterGames[0], title: 'New title' }],
      reminders: [
        { ...reminder, snooze: Date.now() + 900000 },
        { ...reminder, id: 'digest', selection: ['wordle'] },
      ],
    })
    expect(list).toHaveLength(3)
    for (const item of list.slice(0, 2)) {
      expect(item.content.title).toContain('New title')
      expect(item.content.categoryIdentifier).toBe('play')
    }
    expect(list[1].content.body).toMatch(/snooz/i)
    expect(list[2].content.body).toBe('New title')
    for (const c of [
      ...list.map((r) => r.content),
      message(p, '', 'test'),
      message(p, '   '),
    ]) {
      expect(c.title.trim()).toBeTruthy()
      expect(c.body.trim()).toBeTruthy()
    }
  }
})
it('selects four independent channels with correct Expo importance and delivery options', async () => {
  const ids = new Set<string>()
  for (const sound of [true, false])
    for (const vibration of [true, false]) {
      const p = { ...defaults, sound, vibration }
      let created = false
      const create = jest.fn<Notifications['setNotificationChannelAsync']>(
        async () => {
          created = true
        },
      )
      const api = {
        AndroidImportance: { NONE: 2, HIGH: 6, DEFAULT: 5 },
        getNotificationChannelAsync: async (id: string) =>
          id === 'game-reminders'
            ? { importance: 3 }
            : created
              ? { importance: 5 }
              : null,
        setNotificationChannelAsync: create,
        getPermissionsAsync: async () => ({ granted: true }),
        setNotificationCategoryAsync: async () => {},
      } as unknown as Notifications
      await permission(api, false, p)
      await permission(api, false, p)
      expect(create).toHaveBeenCalledTimes(1)
      expect(create).toHaveBeenCalledWith(
        channelId(p),
        expect.objectContaining({
          importance: sound ? 6 : 5,
          enableVibrate: vibration,
          ...(sound ? {} : { sound: null }),
        }),
      )
      const [r] = requests({ ...state, preferences: p })
      expect(r.trigger.channelId).toBe(channelId(p))
      expect(r.content.sound).toBe(sound)
      expect(!!r.content.vibrate).toBe(vibration)
      ids.add(r.trigger.channelId)
    }
  expect(ids.size).toBe(4)
})
it('respects a blocked legacy channel', async () => {
  expect(
    await permission({
      AndroidImportance: { NONE: 2 },
      getNotificationChannelAsync: async () => ({ importance: 2 }),
    } as unknown as Notifications),
  ).toBe('Channel disabled')
})
it('migrates old identifiers once and leaves schedules intact on display-only changes', async () => {
  const ids = new Set(['browshelf:wordle:old'])
  const schedule = jest.fn(async ({ identifier }: { identifier: string }) => {
    ids.add(identifier)
    return identifier
  })
  const api: Scheduler = {
    async getAllScheduledNotificationsAsync() {
      return Array.from(ids, (identifier) => ({ identifier }))
    },
    async cancelScheduledNotificationAsync(id) {
      ids.delete(id)
    },
    scheduleNotificationAsync: schedule,
  }
  await reconcile(api, state, true)
  await reconcile(
    api,
    { ...state, preferences: { ...defaults, clock: '12-hour' } },
    true,
  )
  expect(schedule).toHaveBeenCalledTimes(1)
  await reconcile(
    api,
    { ...state, preferences: { ...defaults, sound: false } },
    true,
  )
  await reconcile(
    api,
    { ...state, preferences: { ...defaults, sound: false, style: 'Simple' } },
    true,
  )
  expect(schedule).toHaveBeenCalledTimes(3)
  expect(ids.size).toBe(1)
  expect(ids.has('browshelf:wordle:old')).toBe(false)
})
it('formats midnight, noon and evening and round trips every hour', () => {
  expect(timeLabel(0, 0, true)).toBe('12:00 AM')
  expect(timeLabel(12, 0, true)).toBe('12:00 PM')
  expect(timeLabel(18, 30, true)).toBe('6:30 PM')
  expect(timeLabel(18, 30, false)).toBe('18:30')
  expect(timeLabel(0, 5, false)).toBe('00:05')
  for (let i = 0; i < 24; i++)
    expect(storageHour(i % 12 || 12, i >= 12)).toBe(i)
  expect(() => storageHour(13, false)).toThrow()
})
it('ignores stale digest taps and disabled or empty digests', () => {
  const response = {
    actionIdentifier: 'tap',
    notification: {
      date: 4,
      request: {
        identifier: 'browshelf:digest:test',
        content: { data: { reminder: 'digest' } },
      },
    },
  }
  const digest = { ...initial('digest'), selection: ['wordle'] }
  for (const r of [digest, { ...digest, enabled: true, selection: [] }]) {
    expect(
      responseHandler('tap')(response, { ...state, reminders: [r] }),
    ).toBeUndefined()
  }
  expect(
    responseHandler('tap')(response, {
      ...state,
      reminders: [{ ...digest, enabled: true }],
    }),
  ).toEqual({ type: 'library' })
})
it('does not turn a missing game into a digest', () => {
  expect(
    requests({
      ...state,
      reminders: [{ ...reminder, id: 'missing', selection: ['wordle'] }],
    }),
  ).toEqual([])
})
