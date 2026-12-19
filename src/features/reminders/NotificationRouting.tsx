import { useRouter, useRootNavigationState } from 'expo-router'
import { useEffect, useEffectEvent } from 'react'
import { Alert } from 'react-native'
import { useLibrary } from '../library/LibraryProvider'
import { useOpenGame } from '../player/useOpenGame'
import { notifications } from './notifications'
import { responseHandler, type Response } from './responses'

const route = responseHandler(notifications?.DEFAULT_ACTION_IDENTIFIER ?? '')
export function NotificationRouting() {
  const { reminders } = useLibrary()
  const open = useOpenGame()
  const router = useRouter()
  const ready = useRootNavigationState()?.key
  const receive = useEffectEvent(async (response: Response) => {
    try {
      const target = route(response, await reminders.read())
      if (
        notifications?.getLastNotificationResponse()?.notification.date ===
        response.notification.date
      )
        notifications.clearLastNotificationResponse()
      if (target?.type === 'library') router.navigate('/')
      else if (target?.type === 'play') open(target.game)
      else if (target?.type === 'snooze')
        Alert.alert(
          'Snooze ' + target.game.title,
          'Choose a delay',
          [15, 30, 60].map((minutes) => ({
            text: minutes + ' min',
            onPress: () => void reminders.snooze(target.game.id, minutes),
          })),
          { cancelable: true },
        )
    } catch {
      Alert.alert('Unable to open reminder')
    }
  })
  useEffect(() => {
    if (!ready || !notifications) return
    const listener =
      notifications.addNotificationResponseReceivedListener(receive)
    const last = notifications.getLastNotificationResponse()
    if (last) void receive(last)
    return () => listener.remove()
  }, [ready])
  return null
}
