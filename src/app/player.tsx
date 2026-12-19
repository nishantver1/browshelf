import { useLibrary } from '../features/library/LibraryProvider'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'

import { EmptyState } from '../components/EmptyState'
import { ScreenHeader } from '../components/Headings'
import { Screen } from '../components/Screen'
import { GamePlayer } from '../features/player/GamePlayer'
import { websiteUrl } from '../shared/websiteUrl'

export default function PlayerRoute() {
  const router = useRouter()
  const { games, savePlayer } = useLibrary()
  const { url, title } = useLocalSearchParams()
  const target = typeof url === 'string' ? websiteUrl(url) : null
  const game = games.find((item) => item.url === target)
  const gameName = typeof title === 'string' ? title.trim().slice(0, 100) : ''

  const close = useCallback(() => {
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [router])

  if (!target) {
    return (
      <Screen>
        <ScreenHeader title="Player" />
        <EmptyState
          icon="link-off"
          title="Invalid website"
          message="A valid HTTP or HTTPS website URL is required."
          action={{ label: 'Back', onPress: close }}
        />
      </Screen>
    )
  }

  return (
    <GamePlayer
      key={target}
      preferences={game?.player}
      savePreferences={game ? (prefs) => savePlayer(game.id, prefs) : undefined}
      title={game?.title || gameName || 'Game player'}
      url={target}
      close={close}
    />
  )
}
