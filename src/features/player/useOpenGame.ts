import { useLibrary } from '../library/LibraryProvider'
import { useRouter } from 'expo-router'

import type { Game } from '../library/library'

export function useOpenGame() {
  const router = useRouter()
  const { played } = useLibrary()
  return (game: Game) => {
    const { title, url } = game
    played(game)
    // The route hook decodes parameters after the router parses the query string.
    router.push({
      pathname: '/player',
      params: {
        url: encodeURIComponent(url),
        title: encodeURIComponent(title),
      },
    })
  }
}
