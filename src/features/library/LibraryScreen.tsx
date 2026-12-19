import { GameMenu } from './GameMenu'
import { useFocusEffect } from 'expo-router'
import { BulkToolbar } from './BulkToolbar'
import { memo, useMemo, useCallback, useState } from 'react'
import {
  BackHandler,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'

import {
  CategoryChip,
  FloatingActionButton,
  IconButton,
} from '../../components/Controls'
import { EmptyState } from '../../components/EmptyState'
import { ScreenHeader, SectionHeader } from '../../components/Headings'
import { Screen } from '../../components/Screen'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type } from '../../theme/tokens'
import { AddGameModal } from './AddGameModal'
import { GameCard, GameListItem } from './GameCard'
import { useLibrary } from './LibraryProvider'
import { SearchBar } from './SearchBar'
import { visibleGames, type Game, type GameSort } from './library'

export function LibraryScreen({
  openGame,
}: {
  openGame: (game: Game) => void
}) {
  const { games, reminders, layout, setLayout, toggleFavourite } = useLibrary()
  const { colors } = useTheme()
  const { width, fontScale } = useWindowDimensions()
  const [managed, manage] = useState<Game>()
  const [editing, edit] = useState<Game>()
  const [adding, setAdding] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selectedCategory, setCategory] = useState<string | null>(null)
  const [favourites, setFavourites] = useState(false)
  const [sort, setSort] = useState<GameSort>('added')
  const categories = [...new Set(games.map((game) => game.category))]
  const category =
    selectedCategory && categories.includes(selectedCategory)
      ? selectedCategory
      : null
  const results = visibleGames(games, query, category, favourites, sort)
  const [selection, setSelection] = useState<Set<string>>()
  const selecting = selection !== undefined
  const visible = results.map((game) => game.id)
  const ids = visible.filter((id) => selection?.has(id))
  // Drop hidden IDs permanently, even if a later search reveals them again.
  if (selection && selection.size !== ids.length) setSelection(new Set(ids))
  const close = () => setSelection(undefined)
  useFocusEffect(
    useCallback(() => {
      if (!selecting) return
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        setSelection(undefined)
        return true
      })
      return () => back.remove()
    }, [selecting]),
  )
  const toggle = useCallback((id: string) => {
    setSelection((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }, [])
  const columns = width >= 330 && fontScale <= 1.45 ? 2 : 1
  const enabled = useMemo(
    () => new Set(reminders.items.filter((r) => r.enabled).map((r) => r.id)),
    [reminders.items],
  )

  function clearFilters() {
    setQuery('')
    setCategory(null)
    setFavourites(false)
  }

  return (
    <>
      <Screen
        footer={
          selecting ? (
            <BulkToolbar
              ids={ids}
              visible={visible}
              select={(values) => setSelection(new Set(values))}
              close={close}
            />
          ) : (
            <FloatingActionButton onPress={() => setAdding(true)} />
          )
        }
      >
        <ScreenHeader
          title="Library"
          subtitle="Your games. One shelf."
          action={
            <IconButton
              icon={searchOpen ? 'close' : 'search'}
              label={searchOpen ? 'Close search' : 'Search library'}
              onPress={() => {
                setSearchOpen(!searchOpen)
                setQuery('')
              }}
            />
          }
        />
        {searchOpen && <SearchBar value={query} onChange={setQuery} />}
        <View style={styles.chips}>
          <CategoryChip
            label="All games"
            selected={!category}
            onPress={() => setCategory(null)}
          />
          {categories.map((item) => (
            <CategoryChip
              key={item}
              label={item}
              selected={category === item}
              onPress={() => setCategory(category === item ? null : item)}
            />
          ))}
        </View>
        <View style={styles.shelf}>
          <View style={styles.shelfTitle}>
            <SectionHeader title="Your shelf" />
            <Text
              accessibilityLiveRegion="polite"
              style={[type.label, { color: colors.muted }]}
            >
              {results.length} {results.length === 1 ? 'game' : 'games'}
            </Text>
          </View>
          <View style={styles.chips}>
            <CategoryChip
              label="Favourites"
              icon="star-border"
              selected={favourites}
              onPress={() => setFavourites(!favourites)}
            />
            <CategoryChip
              label={sort === 'title' ? 'Title A–Z' : 'Added order'}
              icon="sort"
              onPress={() => setSort(sort === 'title' ? 'added' : 'title')}
            />
            <IconButton
              icon={layout === 'grid' ? 'view-list' : 'grid-view'}
              label={
                layout === 'grid'
                  ? 'Switch to list layout'
                  : 'Switch to grid layout'
              }
              onPress={() => setLayout(layout === 'grid' ? 'list' : 'grid')}
            />
          </View>
        </View>
        {games.length === 0 ? (
          <EmptyState
            icon="sports-esports"
            title="Your library is empty"
            message="Add a browser game to start your shelf."
          />
        ) : results.length === 0 ? (
          <EmptyState
            icon="search-off"
            title="No games found"
            message="Try a different search or clear your filters."
            action={{ label: 'Clear filters', onPress: clearFilters }}
          />
        ) : (
          <View style={styles.games}>
            {results.map((game) => (
              <View
                key={game.id}
                style={
                  layout === 'grid' && columns === 2 ? styles.half : styles.full
                }
              >
                <LibraryItem
                  game={game}
                  grid={layout === 'grid'}
                  reminder={enabled.has(game.id)}
                  checked={selection?.has(game.id)}
                  toggle={toggle}
                  manage={manage}
                  open={openGame}
                  favourite={toggleFavourite}
                />
              </View>
            ))}
          </View>
        )}
      </Screen>
      {managed && (
        <GameMenu
          game={managed}
          close={() => manage(undefined)}
          edit={() => {
            edit(managed)
            manage(undefined)
          }}
          play={() => {
            manage(undefined)
            openGame(managed)
          }}
        />
      )}
      {(adding || editing) && (
        <AddGameModal
          game={editing}
          onClose={() => {
            setAdding(false)
            edit(undefined)
          }}
          onSaved={(game, play) => {
            setAdding(false)
            edit(undefined)
            clearFilters()
            if (play) openGame(game)
          }}
        />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: space.sm,
  },
  shelf: { gap: space.xs },
  shelfTitle: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  games: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: space.md,
  },
  half: { width: '48%' },
  full: { width: '100%' },
})

// Keep callbacks stable across taps so unchanged cards skip reconciliation.
const LibraryItem = memo(function LibraryItem({
  game,
  grid,
  reminder,
  checked,
  toggle,
  manage,
  open,
  favourite,
}: {
  game: Game
  grid: boolean
  reminder: boolean
  checked?: boolean
  toggle: (id: string) => void
  manage: (game: Game) => void
  open: (game: Game) => void
  favourite: (id: string) => void
}) {
  const Item = grid ? GameCard : GameListItem
  return (
    <Item
      game={game}
      reminder={reminder}
      checked={checked}
      onSelect={() => toggle(game.id)}
      onManage={checked === undefined ? () => manage(game) : undefined}
      onPlay={() => open(game)}
      onFavourite={checked === undefined ? () => favourite(game.id) : undefined}
    />
  )
})
