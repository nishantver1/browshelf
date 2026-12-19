import { Linking, Platform, Switch, Text, View, Alert } from 'react-native'
import { useLibrary } from '../library/LibraryProvider'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space, type, touchTarget } from '../../theme/tokens'
import { ActionButton, CategoryChip } from '../../components/Controls'
import { clocks, styles, message, timeLabel } from './preferences'
import { SectionHeader } from '../../components/Headings'

async function settings() {
  try {
    if (Number(Platform.Version) >= 26)
      return await Linking.sendIntent(
        'android.settings.APP_NOTIFICATION_SETTINGS',
        [
          {
            key: 'android.provider.extra.APP_PACKAGE',
            value: 'com.browshelf.app',
          },
        ],
      )
  } catch {
    /* Fall back on devices with custom settings activities. */
  }
  await Linking.openSettings().catch(() =>
    Alert.alert('Open Android Settings → Apps → BrowShelf'),
  )
}
export function NotificationPreferences() {
  const { games, reminders: r } = useLibrary()
  const { colors } = useTheme()
  const p = r.preferences
  const sample = r.items.find((i) => i.id !== 'digest')
  const preview = message(
    p,
    games.find((g) => g.id === sample?.id)?.title ??
      games[0]?.title ??
      'BrowShelf',
  )
  const label = { color: colors.text }
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        padding: space.md,
        gap: space.sm,
      }}
    >
      <SectionHeader title="Notification preferences" />
      {(['sound', 'vibration'] as const).map((key) => {
        const name = key === 'sound' ? 'Sound · system default' : 'Vibration'
        return (
          <View
            key={key}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              minHeight: 48,
            }}
          >
            <Text style={[type.body, label, { flex: 1 }]}>{name}</Text>
            <Switch
              style={{ minHeight: touchTarget, minWidth: touchTarget }}
              accessibilityLabel={name}
              value={p[key]}
              trackColor={{ true: colors.primary }}
              onValueChange={(value) => void r.configure({ [key]: value })}
            />
          </View>
        )
      })}
      <Text style={{ color: colors.muted }}>
        Android notification settings and Do Not Disturb take precedence.
      </Text>
      <ActionButton
        primary={false}
        label="Open Android notification settings"
        onPress={settings}
      />
      <Text style={[type.title, label]}>Message style</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {styles.map((style) => (
          <CategoryChip
            key={style}
            label={style}
            selected={style === p.style}
            onPress={() => void r.configure({ style })}
          />
        ))}
      </View>
      <View
        accessibilityLiveRegion="polite"
        style={{
          padding: space.md,
          gap: space.xs,
          backgroundColor: colors.selected,
          borderRadius: radius.md,
        }}
      >
        <Text style={{ color: colors.muted }}>
          Preview ·{' '}
          {timeLabel(sample?.hour ?? 18, sample?.minute ?? 30, r.twelve)}
        </Text>
        <Text style={[type.title, label]}>{preview.title}</Text>
        <Text style={[type.body, label]}>{preview.body}</Text>
      </View>
      <ActionButton label="Send test notification" onPress={r.test} />
      <Text style={[type.title, label]}>Time format</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {clocks.map((clock) => (
          <CategoryChip
            key={clock}
            label={clock}
            selected={clock === p.clock}
            onPress={() => void r.configure({ clock })}
          />
        ))}
      </View>
    </View>
  )
}
