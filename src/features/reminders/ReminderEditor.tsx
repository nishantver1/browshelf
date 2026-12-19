import { timeLabel, storageHour } from './preferences'
import { useRef, useState } from 'react'
import {
  Alert,
  Linking,
  Modal,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { ActionButton, CategoryChip } from '../../components/Controls'
import { ScreenHeader } from '../../components/Headings'
import { Screen } from '../../components/Screen'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type, touchTarget } from '../../theme/tokens'
import { GameCover } from '../library/GameCard'
import { useLibrary } from '../library/LibraryProvider'
import {
  days,
  describe,
  eligible,
  initial,
  nextTime,
  validate,
  type Reminder,
} from './model'

export function PermissionStatus() {
  const { reminders: r } = useLibrary()
  const { colors } = useTheme()
  return (
    <View style={{ gap: space.sm }}>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.text }}>
        Notifications · {r.status}
      </Text>
      {r.failed && (
        <ActionButton label="Scheduling failed · Retry" onPress={r.refresh} />
      )}
      {['Permission denied', 'Channel disabled'].includes(r.status) && (
        <ActionButton
          primary={false}
          label="Android notification settings"
          onPress={() =>
            void Linking.openSettings().catch(() =>
              Alert.alert('Open Android Settings → Apps → BrowShelf'),
            )
          }
        />
      )}
      <Text style={{ color: colors.muted }}>
        Android may delay delivery to save battery. Enabled schedules resume
        when access is restored.
      </Text>
    </View>
  )
}

export function GameHeading({ id }: { id: string }) {
  const { games } = useLibrary()
  const game = games.find((g) => g.id === id)
  const { colors } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      {game && <GameCover game={game} compact />}
      <Text style={[type.heading, { color: colors.text, flex: 1 }]}>
        {game?.title ?? 'Daily digest'}
      </Text>
    </View>
  )
}

function Toggle({
  enabled,
  onChange,
}: {
  enabled: boolean
  onChange: (v: boolean) => void
}) {
  const { colors } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text style={[type.body, { flex: 1, color: colors.text }]}>
        {enabled ? 'Reminder enabled' : 'Reminder disabled'}
      </Text>
      <Switch
        style={{ minHeight: touchTarget, minWidth: touchTarget }}
        accessibilityLabel="Enable reminder"
        value={enabled}
        onValueChange={onChange}
        trackColor={{ true: colors.primary }}
      />
    </View>
  )
}

export function ReminderActions({
  id,
  edit,
}: {
  id: string
  edit: () => void
}) {
  const { reminders } = useLibrary()
  const { colors } = useTheme()
  const item = reminders.items.find((r) => r.id === id)
  const digest = id === 'digest'
  const next =
    item?.enabled && reminders.status === 'Allowed' && !reminders.failed
      ? nextTime(item)
      : undefined
  return (
    <>
      {item && (
        <>
          <Text style={[type.body, { color: colors.text }]}>
            {describe(item, reminders.twelve)}
            {next
              ? ' · Next planned ' +
                next.toLocaleDateString() +
                ' ' +
                timeLabel(next.getHours(), next.getMinutes(), reminders.twelve)
              : ''}
          </Text>
          <Toggle
            enabled={item.enabled}
            onChange={(enabled) => {
              if (enabled && digest && !item.selection.length) edit()
              else void reminders.save({ ...item, enabled })
            }}
          />
          {item.enabled &&
            (reminders.status !== 'Allowed' || reminders.failed) && (
              <PermissionStatus />
            )}
        </>
      )}
      <ActionButton
        primary={false}
        label={
          (item ? 'Edit ' : 'Set ') + (digest ? 'daily digest' : 'reminder')
        }
        icon="notifications"
        onPress={edit}
      />
      {item && (
        <ActionButton
          primary={false}
          label={digest ? 'Remove digest' : 'Remove reminder'}
          icon="delete-outline"
          onPress={() => reminders.remove(id)}
        />
      )}
    </>
  )
}
function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}
export function ReminderEditor({
  id,
  close,
}: {
  id: string
  close: () => void
}) {
  const { games, reminders } = useLibrary()
  const { colors } = useTheme()
  const current = reminders.items.find((r) => r.id === id)
  const [draft, set] = useState<Reminder>(current ?? initial(id))
  const [twelve] = useState(reminders.twelve)
  const [pm, setPm] = useState(draft.hour >= 12)
  const [hour, setHour] = useState(
    twelve
      ? String(draft.hour % 12 || 12)
      : String(draft.hour).padStart(2, '0'),
  )
  const [minute, setMinute] = useState(String(draft.minute).padStart(2, '0'))
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const digest = id === 'digest'
  const choices = games.filter(eligible)
  async function save() {
    if (saving.current) return
    const value = { ...draft, hour: Number(hour), minute: Number(minute) }
    try {
      if (!/^\d{1,2}$/.test(hour) || !/^\d{1,2}$/.test(minute))
        throw Error('Enter hours and minutes.')
      if (twelve) value.hour = storageHour(value.hour, pm)
      validate(value)
    } catch (error) {
      Alert.alert('Check reminder', (error as Error).message)
      return
    }
    saving.current = true
    setBusy(true)
    if (await reminders.save(value)) close()
    else {
      saving.current = false
      setBusy(false)
    }
  }
  const field = {
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    padding: 12,
    fontSize: 22,
    minHeight: touchTarget,
    minWidth: 72,
    flex: 1,
  }
  return (
    <Modal onRequestClose={busy ? () => {} : close}>
      <Screen>
        <ScreenHeader title={current ? 'Edit reminder' : 'New reminder'} />
        <GameHeading id={id} />
        <Toggle
          enabled={draft.enabled}
          onChange={(enabled) => set({ ...draft, enabled })}
        />
        <Text style={{ color: colors.text }}>
          Local time · {twelve ? '12' : '24'}-hour clock
        </Text>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
        >
          <TextInput
            accessibilityLabel={twelve ? 'Hour, 1 to 12' : 'Hour, 0 to 23'}
            style={field}
            keyboardType="number-pad"
            selectTextOnFocus
            maxLength={2}
            value={hour}
            onChangeText={setHour}
          />
          <Text style={{ color: colors.text }}>:</Text>
          <TextInput
            accessibilityLabel="Minute, 0 to 59"
            style={field}
            keyboardType="number-pad"
            selectTextOnFocus
            maxLength={2}
            returnKeyType="done"
            value={minute}
            onChangeText={setMinute}
          />
        </View>
        {twelve && (
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {['AM', 'PM'].map((label, i) => (
              <CategoryChip
                key={label}
                label={label}
                selected={pm === !!i}
                onPress={() => setPm(!!i)}
              />
            ))}
          </View>
        )}
        {digest ? (
          <>
            <Text style={{ color: colors.text }}>
              Select saved daily and mixed games. Individual reminders still
              arrive separately. Disable them to avoid extra alerts.
            </Text>
            {!choices.length && (
              <Text style={{ color: colors.muted }}>
                Save a daily puzzle from Browse first.
              </Text>
            )}
            {choices.map((g) => (
              <CategoryChip
                key={g.id}
                label={g.title}
                selected={draft.selection.includes(g.id)}
                onPress={() =>
                  set({ ...draft, selection: toggle(draft.selection, g.id) })
                }
              />
            ))}
          </>
        ) : (
          <>
            <View
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}
            >
              {(['daily', 'weekly', 'custom'] as const).map((kind) => (
                <CategoryChip
                  key={kind}
                  label={kind[0].toUpperCase() + kind.slice(1)}
                  selected={kind === draft.kind}
                  onPress={() =>
                    set({
                      ...draft,
                      kind,
                      days:
                        kind === 'daily'
                          ? []
                          : kind === 'weekly'
                            ? [draft.days[0] ?? new Date().getDay()]
                            : draft.days,
                    })
                  }
                />
              ))}
            </View>
            {draft.kind !== 'daily' && (
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: space.sm,
                }}
              >
                {days.map((day, i) => (
                  <CategoryChip
                    key={day}
                    label={day}
                    selected={draft.days.includes(i)}
                    onPress={() =>
                      set({
                        ...draft,
                        days:
                          draft.kind === 'weekly'
                            ? [i]
                            : toggle(draft.days, i).sort(),
                      })
                    }
                  />
                ))}
              </View>
            )}
          </>
        )}
        <PermissionStatus />
        <ActionButton
          disabled={busy}
          label={busy ? 'Saving…' : 'Save'}
          onPress={save}
        />
        {!busy && (
          <>
            <ActionButton label="Cancel" primary={false} onPress={close} />
            {current && (
              <ActionButton
                primary={false}
                label="Delete reminder"
                onPress={() => reminders.remove(id, close)}
              />
            )}
          </>
        )}
      </Screen>
    </Modal>
  )
}
