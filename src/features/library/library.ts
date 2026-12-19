import type { ImageSourcePropType } from 'react-native'

export type Game = {
  id: string
  title: string
  category: string
  url: string
  cover?: ImageSourcePropType
  favourite?: boolean
}

export type LibraryLayout = 'grid' | 'list'
export type GameSort = 'added' | 'title'

export function visibleGames(
  games: Game[],
  query: string,
  category: string | null,
  favouritesOnly: boolean,
  sort: GameSort,
) {
  const term = query.trim().toLowerCase()
  const matches = games.filter(
    (game) =>
      (!category || game.category === category) &&
      (!favouritesOnly || game.favourite) &&
      (game.title.toLowerCase().includes(term) ||
        game.category.toLowerCase().includes(term)),
  )
  return sort === 'title'
    ? matches.sort((a, b) => a.title.localeCompare(b.title))
    : matches
}
