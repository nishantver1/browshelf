import { useFocusEffect, useRouter } from 'expo-router'
import { useState, useCallback, useRef } from 'react'
import { Alert, AppState, Text, View, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ActionButton, IconButton } from '../components/Controls'
import { SectionHeader } from '../components/Headings'
import { Screen } from '../components/Screen'
import { sources, type Statistics } from '../database/statistics'
import { counterModule } from '../features/blocking/statistics'
import { useLibrary } from '../features/library/LibraryProvider'
import { useTheme } from '../theme/ThemeProvider'
import { radius, space, type } from '../theme/tokens'

export default function StatisticsScreen() {
  const { statistics } = useLibrary()
  const { colors } = useTheme()
  const router = useRouter()
  const [data, setData] = useState<Statistics>()
  const [error, setError] = useState('')
  const [resetting, setResetting] = useState(false)
  const revision = useRef(0)
  const load = useCallback(
    async (reset = false) => {
      const current = ++revision.current
      try {
        if (reset) await statistics.reset()
        const next = await statistics.read()
        if (current === revision.current) {
          setData(next)
          setError('')
        }
      } catch {
        if (current === revision.current)
          setError(
            reset
              ? 'Could not confirm the reset. Refresh to check the totals.'
              : 'Could not load statistics. Please retry.',
          )
      }
    },
    [statistics],
  )
  useFocusEffect(
    useCallback(() => {
      void load()
      const refresh = AppState.addEventListener('change', (state) => {
        if (state === 'active') void load()
      })
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void load()
      }, 60000)
      return () => {
        revision.current++
        refresh.remove()
        clearInterval(timer)
      }
    }, [load]),
  )
  function confirm() {
    Alert.alert(
      'Reset blocking statistics?',
      'Clear all saved counts and current session counts on this device? Your games and blocking preferences will stay unchanged.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            setResetting(true)
            void load(true).finally(() => setResetting(false))
          },
        },
      ],
    )
  }
  const panel = {
    borderRadius: radius.md,
    padding: space.lg,
    gap: space.md,
    backgroundColor: colors.surface,
  }
  const muted = [type.body, { color: colors.muted }]
  const max = Math.max(1, ...(data?.week.map((item) => item.count) ?? []))
  function row(label: string, count: number, key: string, bar = false) {
    return (
      <View
        key={key}
        accessible
        accessibilityLabel={label + ', ' + count.toLocaleString()}
        style={{ gap: space.xs }}
      >
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Text style={[type.body, { flex: 1, color: colors.text }]}>
            {label}
          </Text>
          <Text style={[type.title, { color: colors.primary }]}>
            {count.toLocaleString()}
          </Text>
        </View>
        {bar && (
          <View
            style={{
              height: 6,
              backgroundColor: colors.elevated,
              borderRadius: radius.pill,
            }}
          >
            <View
              style={{
                height: 6,
                width: `${(100 * count) / max}%`,
                backgroundColor: colors.primary,
                borderRadius: radius.pill,
              }}
            />
          </View>
        )}
      </View>
    )
  }
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton
          icon="arrow-back"
          label="Back"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/')
          }
        />
        <Text
          accessibilityRole="header"
          style={[type.heading, { color: colors.text, flex: 1 }]}
        >
          Content Blocking Statistics
        </Text>
        <IconButton
          icon="refresh"
          label="Refresh statistics"
          onPress={() => void load()}
        />
      </View>
      {!counterModule && (
        <Text style={muted}>
          Install the B4 Android build to count new requests.
        </Text>
      )}
      {!!error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[type.body, { color: colors.error }]}
        >
          {error}
        </Text>
      )}
      {!data && !error && (
        <ActivityIndicator
          color={colors.primary}
          accessibilityLabel="Loading statistics"
        />
      )}
      {data && (
        <>
          <View style={[panel, { backgroundColor: colors.selected }]}>
            <Text style={[type.title, { color: colors.text }]}>
              Network requests blocked
            </Text>
            <Text style={[type.display, { color: colors.primary }]}>
              {data.total.toLocaleString()}
            </Text>
            {row('Today', data.today, 'today')}
          </View>
          <Text style={muted}>
            Each blocked request counts once. A single ad can make multiple
            requests. Cosmetic changes are excluded.
          </Text>
          {!data.total && (
            <Text style={muted}>
              No blocked requests yet. Enable Network Blocking and play a game
              to start counting.
            </Text>
          )}
          <View style={panel}>
            <SectionHeader title="Last seven days" />
            {data.week.map(({ day, count }, i) =>
              row(
                i === 6
                  ? 'Today'
                  : new Date(day * 86400000).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      timeZone: 'UTC',
                    }),
                count,
                String(day),
                true,
              ),
            )}
          </View>
          <View style={panel}>
            <SectionHeader title="By source" />
            {data.counts.length ? (
              data.counts.map(({ source, count }) =>
                row(sources[source], count, source),
              )
            ) : (
              <Text style={muted}>No source counts yet.</Text>
            )}
            <Text style={muted}>
              Overlapping matches use one source in priority order — custom
              domains, bundled rules, EasyList, then EasyPrivacy.
            </Text>
          </View>
          <View style={panel}>
            <SectionHeader title="By saved game" />
            {data.games.length ? (
              data.games.map(({ game, title, count }) =>
                row(title, count, game),
              )
            ) : (
              <Text style={muted}>No saved game counts yet.</Text>
            )}
            <Text style={muted}>
              Unsaved and deleted games contribute only to combined totals.
            </Text>
          </View>
          <Text style={muted}>
            Stored on this device only. Daily totals are kept for 30 days.
          </Text>
          {!!data.total &&
            (resetting ? (
              <ActivityIndicator
                accessibilityLabel="Resetting statistics"
                color={colors.primary}
              />
            ) : (
              <ActionButton
                label="Reset statistics"
                icon="delete-outline"
                primary={false}
                onPress={confirm}
              />
            ))}
        </>
      )}
      <SafeAreaView edges={['bottom']} />
    </Screen>
  )
}
