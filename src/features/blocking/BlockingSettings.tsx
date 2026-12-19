import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Text, View, TextInput, Switch } from 'react-native'
import { ActionButton, IconButton } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { space, radius, touchTarget, type } from '../../theme/tokens'
import { useLibrary } from '../library/LibraryProvider'
import { normalizeDomain } from './domains'
import type { BlockingSettings as Preferences } from './preferences'
import { filters } from './lists'
import { counterModule } from './statistics'
import { nativeBlocking } from './availability'

const switches = [
  ['enabled', 'Enable content blocking'],
  ['cosmetic', 'Hide selected advertisements'],
  ['network', 'Network Blocking'],
  ['popups', 'Block unwanted pop-ups'],
  ['easyList', 'EasyList · ads'],
  ['easyPrivacy', 'EasyPrivacy · trackers'],
] as const
export function BlockingSettings() {
  const router = useRouter()
  const { blocking, changeBlocking, lists } = useLibrary()

  const [error, setError] = useState('')
  const { colors } = useTheme()
  const body = [type.body, { color: colors.text }]
  const caption = [type.body, { color: colors.muted }]
  async function save(change: (current: Preferences) => Preferences) {
    setError('')
    try {
      await changeBlocking(change)
      return true
    } catch {
      setError('Could not save the change. Please try again.')
      return false
    }
  }
  function unavailable(key: string) {
    if (key === 'network') return !nativeBlocking
    return (key === 'easyList' || key === 'easyPrivacy') && !filters
  }
  return (
    <View style={{ gap: space.sm, padding: space.lg }}>
      <ActionButton
        primary={false}
        icon="bar-chart"
        label="Content Blocking Statistics"
        onPress={() => router.push('/statistics')}
      />
      {!counterModule && (
        <Text style={caption}>
          Session counts need the B4 Android build. Older builds may offer fewer
          blocking features.
        </Text>
      )}
      {switches.map(([key, label]) => (
        <View
          key={key}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: touchTarget,
            gap: space.sm,
          }}
        >
          <Text style={[...body, { flex: 1 }]}>{label}</Text>
          <Switch
            accessibilityLabel={label}
            disabled={unavailable(key)}
            value={blocking[key] && !unavailable(key)}
            trackColor={{ true: colors.primary, false: colors.outline }}
            thumbColor={blocking[key] ? colors.onPrimary : colors.surface}
            style={{ minHeight: touchTarget, minWidth: touchTarget }}
            onValueChange={(value) =>
              void save((current) => ({ ...current, [key]: value }))
            }
          />
        </View>
      ))}
      <Text style={caption}>
        Selected features run when blocking is enabled globally or for a game.
        Cosmetic filtering hides page elements after loading. Network Blocking
        stops matching requests before they load. It requires the updated
        Android build and is unavailable in Expo Go.
      </Text>
      <Text style={caption}>
        Pop-up blocking silences prompts. Review a new link under More options.
        External links always need your approval.
      </Text>
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: colors.error }}>
          {error}
        </Text>
      )}
      <Text
        accessibilityRole="header"
        style={[type.title, { color: colors.text }]}
      >
        Filter lists
      </Text>
      <Text style={caption}>
        Selecting a list downloads it from easylist.to and checks for updates
        every four days while the app is active, even if the master switch is
        off. Lists by The EasyList authors · CC BY-SA 3.0.
      </Text>
      {!filters && (
        <Text style={caption}>
          Install the updated Android build to use downloaded lists and custom
          blocks.
        </Text>
      )}
      {filters &&
        (['EasyList', 'EasyPrivacy'] as const).map((name) => {
          const selected =
            name === 'EasyList' ? blocking.easyList : blocking.easyPrivacy
          const status = lists.report?.[name]
          return (
            <View key={name} style={{ gap: space.xs }}>
              <Text style={body}>
                {name} ·{' '}
                {!selected
                  ? 'Off'
                  : status?.updated
                    ? 'Cached'
                    : 'No cached rules'}
              </Text>
              {!!status?.updated && (
                <Text style={caption}>
                  Last updated {new Date(status.updated).toLocaleString()}
                  {'\n'}
                  {status.supported} supported · {status.skipped} skipped ·{' '}
                  {status.invalid} invalid
                </Text>
              )}
              {selected && status?.failed && (
                <Text accessibilityRole="alert" style={{ color: colors.error }}>
                  Update failed.{' '}
                  {status.updated
                    ? 'Using saved rules.'
                    : 'Check your connection and retry.'}
                </Text>
              )}
            </View>
          )
        })}
      {lists.failed && (
        <Text accessibilityRole="alert" style={{ color: colors.error }}>
          Could not access filter storage. Retry the update.
        </Text>
      )}
      {filters &&
        (blocking.easyList || blocking.easyPrivacy) &&
        (lists.loading ? (
          <Text accessibilityLiveRegion="polite" style={caption}>
            Checking filter lists…
          </Text>
        ) : (
          <ActionButton
            label="Update filter lists"
            icon="refresh"
            onPress={lists.refresh}
          />
        ))}
      <DomainEditor field="domains" />
      {!!filters && <DomainEditor field="blocked" />}
    </View>
  )
}

function DomainEditor({ field }: { field: 'domains' | 'blocked' }) {
  const { blocking, changeBlocking } = useLibrary()
  const { colors } = useTheme()
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const allowed = field === 'domains'
  const body = [type.body, { color: colors.text }]
  const caption = [type.body, { color: colors.muted }]
  async function save(change: (current: Preferences) => Preferences) {
    setError('')
    try {
      await changeBlocking(change)
      return true
    } catch {
      setError('Could not save the change. Please try again.')
      return false
    }
  }
  async function add() {
    const domain = normalizeDomain(input)
    if (!domain) {
      setError(
        'Enter a domain such as example.org or *.example.org, without a URL, path or port.',
      )
      return
    }
    if (!allowed && blocking.blocked.length >= 256) {
      setError('Remove a domain before adding another. The limit is 256.')
      return
    }
    if (blocking[field].includes(domain)) {
      setError('This domain is already on this list.')
      return
    }
    if (
      await save((current) => ({
        ...current,
        [field]: [...new Set([...current[field], domain])].sort(),
      }))
    )
      setInput((old) => (old === input ? '' : old))
  }
  return (
    <View style={{ gap: space.sm }}>
      <Text
        accessibilityRole="header"
        style={[type.title, { color: colors.text, marginTop: space.md }]}
      >
        {allowed ? 'Domain allowlist' : 'Custom blocked domains'}
      </Text>
      <Text style={caption}>
        Enter an exact hostname or use *.example.org for descendants only.
        {allowed
          ? ' Allowed sites skip both filters. Allowed resources bypass network filtering. Pop-up settings stay in effect.'
          : ' Blocks subresources when Network Blocking is on. Your allowlist takes priority.'}
      </Text>
      <TextInput
        accessibilityLabel={allowed ? 'Allowed domain' : 'Blocked domain'}
        value={input}
        onChangeText={(value) => {
          setInput(value)
          setError('')
        }}
        keyboardType="url"
        autoCorrect={false}
        autoCapitalize="none"
        placeholder="example.org"
        placeholderTextColor={colors.muted}
        onSubmitEditing={add}
        style={[
          ...body,
          {
            borderWidth: 1,
            borderColor: colors.outline,
            borderRadius: radius.sm,
            minHeight: touchTarget,
            padding: space.md,
          },
        ]}
      />
      <ActionButton
        label={allowed ? 'Add domain' : 'Block domain'}
        icon="add"
        onPress={add}
      />
      {!!error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[type.body, { color: colors.error }]}
        >
          {error}
        </Text>
      )}
      {!blocking[field].length && (
        <Text style={caption}>
          {allowed ? 'No allowed domains yet.' : 'No custom blocks yet.'}
        </Text>
      )}
      {blocking[field].map((domain) => (
        <View
          key={domain}
          style={{ flexDirection: 'row', alignItems: 'center' }}
        >
          <Text style={[...body, { flex: 1 }]}>{domain}</Text>
          <IconButton
            icon="remove-circle-outline"
            label={'Remove ' + domain}
            onPress={() =>
              save((current) => ({
                ...current,
                [field]: current[field].filter((item) => item !== domain),
              }))
            }
          />
        </View>
      ))}
    </View>
  )
}
