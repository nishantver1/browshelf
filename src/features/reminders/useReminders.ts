import { useCallback, useEffect, useState } from 'react'
import { Alert, AppState, NativeModules } from 'react-native'
import type { reminderStore } from '../../database/reminders'
import type { Reminder } from './model'
import { notifications as api, permission } from './notifications'
import {
  channelId,
  defaults,
  message,
  delivery,
  type Preferences,
} from './preferences'
import { reconcile } from './scheduler'

type Store = ReturnType<typeof reminderStore>
export function useReminders(
  store: Store,
  enqueue: <T>(task: () => Promise<T>) => Promise<T>,
) {
  const [preferences, setPreferences] = useState(defaults)
  const [system12, setSystem12] = useState(
    () =>
      !!Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions()
        .hour12,
  )
  const [items, setItems] = useState<Reminder[]>([])
  const [status, setStatus] = useState('Checking…')
  const [failed, setFailed] = useState(false)
  const sync = useCallback(
    async (enable = false) => {
      try {
        const state = await store.read()
        setPreferences(state.preferences)
        const clock = NativeModules.BrowShelfClock
        if (clock) setSystem12(!(await clock.is24Hour()))
        setItems(state.reminders)
        if (!api) {
          setStatus('Unavailable · rebuild the Android client')
          return false
        }
        const result = await permission(api, enable, state.preferences)
        setStatus(result)
        await reconcile(api, state, result === 'Allowed')
        setFailed(false)
        return !enable || result === 'Allowed'
      } catch {
        setFailed(true)
        return false
      }
    },
    [store],
  )
  const refresh = useCallback(() => enqueue(() => sync()), [enqueue, sync])
  useEffect(() => {
    void refresh()
    const subscription = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh()
    })
    return () => subscription.remove()
  }, [refresh])
  function change(operation: () => Promise<void>, enable = false) {
    return enqueue(async () => {
      try {
        await operation()
      } catch {
        Alert.alert(
          'Could not save reminder',
          'Check your Library and available storage.',
        )
        return false
      }
      await sync(enable)
      return true
    })
  }
  function save(r: Reminder) {
    return change(
      () => store.save(r),
      r.enabled && !items.some((item) => item.id === r.id && item.enabled),
    )
  }
  function remove(id: string, after?: () => void) {
    Alert.alert('Remove reminder?', 'This also cancels any snooze.', [
      { text: 'Cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          void change(() => store.remove(id)).then((ok) => {
            if (ok) after?.()
          }),
      },
    ])
  }
  async function test() {
    try {
      if (!api || (await permission(api, false, preferences)) !== 'Allowed') {
        Alert.alert(
          'Notifications unavailable',
          'Enable a reminder and allow notifications first.',
        )
        return
      }
      await api.scheduleNotificationAsync({
        identifier: 'browshelf:test',
        content: {
          ...message(preferences, '', 'test'),
          ...delivery(preferences),
          data: { reminder: 'test' },
        },
        trigger: { channelId: channelId(preferences) },
      })
    } catch {
      Alert.alert('Test notification failed')
    }
  }
  return {
    preferences,
    twelve:
      preferences.clock === 'Follow system'
        ? system12
        : preferences.clock === '12-hour',
    configure: (patch: Partial<Preferences>) =>
      change(() => store.configure(patch)),
    items,
    status,
    failed,
    refresh,
    sync,
    save,
    remove,
    test,
    snooze: (id: string, minutes: number) =>
      change(() => store.snooze(id, minutes)),
    read: () => enqueue(store.read),
  }
}
