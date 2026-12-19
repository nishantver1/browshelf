import { useEffect, useState } from 'react'
import { ActivityIndicator, View, Text } from 'react-native'
import { EmptyState } from '../../components/EmptyState'
import { useTheme } from '../../theme/ThemeProvider'
import { type, space } from '../../theme/tokens'
import { useLibrary } from '../library/LibraryProvider'
import type { Source } from '../catalogs/types'
import { Sources } from './Sources'
import { CommunityGames } from './CommunityGames'

export function Community({
  management,
  manage,
}: {
  management: boolean
  manage: () => void
}) {
  const { catalogs } = useLibrary()
  const { colors } = useTheme()
  const [sources, setSources] = useState<Source[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let live = true
    catalogs.all().then(
      (data) => {
        if (live) setSources(data)
      },
      () => {
        if (live) setFailed(true)
      },
    )
    return () => {
      live = false
    }
  }, [catalogs, attempt])
  if (!sources)
    return (
      <View style={{ padding: space.lg, gap: space.md }}>
        {failed ? (
          <EmptyState
            icon="error-outline"
            title="Couldn't load sources"
            message="Check device storage and try again."
            action={{
              label: 'Retry',
              onPress: () => {
                setFailed(false)
                retry((n) => n + 1)
              },
            }}
          />
        ) : (
          <>
            <ActivityIndicator color={colors.primary} />
            <Text
              accessibilityLiveRegion="polite"
              style={[type.body, { color: colors.muted }]}
            >
              Loading cached catalogs…
            </Text>
          </>
        )}
      </View>
    )
  return management ? (
    <Sources initial={sources} repo={catalogs} />
  ) : (
    <CommunityGames sources={sources} manage={manage} />
  )
}
