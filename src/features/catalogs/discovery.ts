import type { Source, CatalogGame } from './types'
export type Entry = { game: CatalogGame; source: Source }
export function communityGames(
  sources: Source[],
  query = '',
  category = '',
  url = '',
): Entry[] {
  const term = query.trim().toLowerCase()
  return sources
    .filter((s) => s.enabled && (!url || url === s.url))
    .flatMap((source) =>
      source.catalog.games
        .filter(
          (game) =>
            (!category || game.category === category) &&
            (!term ||
              [game.title, game.description, ...(game.tags ?? [])].some(
                (text) => text.toLowerCase().includes(term),
              )),
        )
        .map((game) => ({ game, source })),
    )
}
export function toggleSelection(selected: Entry[], entry: Entry) {
  return selected.some((e) => e.game.url === entry.game.url)
    ? selected.filter((e) => e.game.url !== entry.game.url)
    : [...selected, entry]
}
