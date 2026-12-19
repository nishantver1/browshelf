import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo'
import { Platform } from 'react-native'
import { channelId as channelFor, defaults } from './preferences'
import { type Scheduler } from './scheduler'
import type { Response } from './responses'

type Permission = { granted: boolean; canAskAgain: boolean; status: string }
export interface Notifications extends Scheduler {
  AndroidImportance: { NONE: number; HIGH: number; DEFAULT: number }
  DEFAULT_ACTION_IDENTIFIER: string
  setNotificationHandler(handler: {
    handleNotification: () => Promise<Record<string, boolean>>
  }): void
  setNotificationChannelAsync(
    id: string,
    options: {
      name: string
      importance: number
      sound?: null
      enableVibrate: boolean
    },
  ): Promise<unknown>
  getNotificationChannelAsync(
    id: string,
  ): Promise<{ importance: number } | null>
  setNotificationCategoryAsync(
    id: string,
    actions: {
      identifier: string
      buttonTitle: string
      options: { opensAppToForeground: boolean }
    }[],
  ): Promise<unknown>
  getPermissionsAsync(): Promise<Permission>
  requestPermissionsAsync(): Promise<Permission>
  getLastNotificationResponse(): Response | null
  clearLastNotificationResponse(): void
  addNotificationResponseReceivedListener(fn: (r: Response) => void): {
    remove(): void
  }
}
function load() {
  try {
    if (
      Platform.OS !== 'android' ||
      isRunningInExpoGo() ||
      !requireOptionalNativeModule('ExpoNotificationScheduler')
    )
      return
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Older clients lack the native scheduler.
    const api: Notifications = require('expo-notifications')
    api.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    })
    return api
  } catch {
    return
  }
}
export const notifications = load()
export async function permission(
  api: Notifications,
  enable = false,
  p = defaults,
) {
  if (Number(Platform.Version) >= 26) {
    const channelId = channelFor(p)
    // SDK 58 uses Expo enum values, not Android platform constants.
    const { NONE, HIGH, DEFAULT } = api.AndroidImportance
    const legacy = await api.getNotificationChannelAsync('game-reminders')
    if (legacy?.importance === NONE) return 'Channel disabled'
    let channel = await api.getNotificationChannelAsync(channelId)
    if (!channel) {
      await api.setNotificationChannelAsync(channelId, {
        name:
          'Game reminders · ' +
          (p.sound ? 'Sound' : 'Silent') +
          (p.vibration ? ' + vibration' : ''),
        importance: p.sound ? HIGH : DEFAULT,
        // Omitted sound uses Android's default URI. Null explicitly silences it.
        ...(p.sound ? {} : { sound: null }),
        enableVibrate: p.vibration,
      })
      channel = await api.getNotificationChannelAsync(channelId)
    }
    if (!channel || channel.importance === NONE) return 'Channel disabled'
  }
  let result = await api.getPermissionsAsync()
  if (
    enable &&
    !result.granted &&
    result.canAskAgain &&
    Number(Platform.Version) >= 33
  )
    result = await api.requestPermissionsAsync()
  if (!result.granted)
    return result.status === 'undetermined'
      ? 'Permission needed'
      : 'Permission denied'
  await api.setNotificationCategoryAsync(
    'play',
    [
      ['play', 'Play now'],
      ['snooze', 'Snooze…'],
    ].map(([identifier, buttonTitle]) => ({
      identifier,
      buttonTitle,
      options: { opensAppToForeground: true },
    })),
  )
  return 'Allowed'
}
