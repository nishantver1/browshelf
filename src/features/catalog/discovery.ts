import { catalog, type CatalogEntry, type Category } from './catalog'
import type { Game } from '../library/library'

export type Filter = Category | 'All games' | 'Daily puzzles'
export type Collection = { title: string; entries: CatalogEntry[] }

export function hasDailyPuzzle(entry: CatalogEntry) {
  return entry.gameplay !== 'unlimited'
}

export function findGames(query: string, filter: Filter) {
  const terms = query.trim().toLowerCase().split(/\s+/)
  return catalog
    .filter((entry) => {
      if (
        filter === 'Daily puzzles'
          ? !hasDailyPuzzle(entry)
          : filter !== 'All games' && entry.category !== filter
      )
        return false
      const keywords = [
        entry.title,
        entry.description,
        entry.category,
        ...(entry.tags ?? []),
      ]
        .join(' ')
        .toLowerCase()
      return terms.every((term) => keywords.includes(term))
    })
    .sort((a, b) => a.title.localeCompare(b.title))
}

// Give each game one home on the overview. The Daily filter spans all shelves.
function shelf(entry: CatalogEntry) {
  if (entry.featured) return 'Featured games'
  if (entry.category === 'Geography') return 'Geography'
  if (entry.category === 'Logic' || !hasDailyPuzzle(entry))
    return 'Casual and creative'
  return 'Daily puzzles'
}
export const collections: Collection[] = [
  'Featured games',
  'Daily puzzles',
  'Geography',
  'Casual and creative',
]
  .map((title) => ({
    title,
    entries: catalog.filter((entry) => shelf(entry) === title),
  }))
  .filter((item) => item.entries.length > 0)

// Only pass a real library row to the player when its normalized URL matches.
export function playCatalogGame(
  entry: CatalogEntry,
  saved: ReadonlyMap<string, Game>,
  openGame: (game: Game) => void,
) {
  openGame(saved.get(entry.url) ?? entry)
}
