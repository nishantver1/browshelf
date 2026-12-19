import { NotificationPreferences } from '../features/reminders/NotificationPreferences'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { Screen } from '../components/Screen'
import { ActionButton, IconButton } from '../components/Controls'
import { ScreenHeader } from '../components/Headings'
import { useTheme } from '../theme/ThemeProvider'
import { space, radius } from '../theme/tokens'
import { useLibrary } from '../features/library/LibraryProvider'
import {
  GameHeading,
  PermissionStatus,
  ReminderActions,
  ReminderEditor,
} from '../features/reminders/ReminderEditor'

export default function Reminders() {
  const { games, reminders } = useLibrary()
  const { colors } = useTheme()
  const router = useRouter()
  const [id, edit] = useState<string>()
  const [adding, add] = useState(false)
  const available = games.filter(
    (g) => !reminders.items.some((r) => r.id === g.id),
  )
  const ids = reminders.items.map((r) => r.id).filter((id) => id !== 'digest')
  return (
    <Screen>
      <ScreenHeader
        title="Reminders"
        action={
          <IconButton
            label="Close"
            icon="close"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/')
            }
          />
        }
      />
      <PermissionStatus />
      <NotificationPreferences />
      {!ids.length && (
        <Text style={{ color: colors.muted }}>
          No game reminders yet. Choose a saved game to get started.
        </Text>
      )}
      <ActionButton
        label={adding ? 'Cancel selection' : 'Add reminder'}
        icon={adding ? 'close' : 'add'}
        onPress={() => add(!adding)}
      />
      {adding &&
        (!available.length ? (
          <Text style={{ color: colors.text }}>
            Save another game to your Library first.
          </Text>
        ) : (
          available.map((g) => (
            <ActionButton
              primary={false}
              key={g.id}
              label={g.title}
              onPress={() => {
                edit(g.id)
                add(false)
              }}
            />
          ))
        ))}
      {[...ids, 'digest'].map((key) => (
        <View
          key={key}
          style={{
            backgroundColor: colors.surface,
            padding: space.md,
            gap: space.sm,
            borderRadius: radius.md,
          }}
        >
          <GameHeading id={key} />
          <ReminderActions id={key} edit={() => edit(key)} />
        </View>
      ))}
      {id && <ReminderEditor id={id} close={() => edit(undefined)} />}
    </Screen>
  )
}
