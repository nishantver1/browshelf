import { useRef, useState, useMemo } from 'react'
import {
  FlatList,
  Keyboard,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  ActionButton,
  CategoryChip,
  IconButton,
} from '../../components/Controls'
import { EmptyState } from '../../components/EmptyState'
import { ScreenHeader, SectionHeader } from '../../components/Headings'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type } from '../../theme/tokens'
import { AddGameModal } from '../library/AddGameModal'
import { SearchBar } from '../library/SearchBar'
import { useLibrary } from '../library/LibraryProvider'
import type { Game } from '../library/library'
import { catalog, categories, type CatalogEntry } from '../catalog/catalog'
import {
  collections,
  findGames,
  playCatalogGame,
  type Filter,
  type Collection,
} from '../catalog/discovery'
import { GameDetailsSheet } from '../catalog/GameDetailsSheet'
import { Community } from './Community'
import { CatalogCard } from './CatalogCard'

export function BrowseScreen({ openGame }: { openGame: (game: Game) => void }) {
  const { colors } = useTheme()
  const [section, setSection] = useState<'Featured' | 'Catalogs' | 'Sources'>(
    'Featured',
  )
  const { width, fontScale } = useWindowDimensions()
  const { games, saveGame } = useLibrary()
  const saved = useMemo(
    () => new Map(games.map((game) => [game.url, game])),
    [games],
  )
  const [adding, setAdding] = useState(false)
  const [selected, select] = useState<CatalogEntry>()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter | null>(null)
  const [added, setAdded] = useState<string>()
  const notice = games.find((game) => game.id === added)
  const [error, setError] = useState('')
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const active = filter ?? (query.trim() ? 'All games' : null)
  const data = active ? findGames(query, active) : collections
  const cardWidth = Math.min(
    width - 2 * space.lg,
    Math.max(148, Math.min(206, width * 0.4), 148 * fontScale),
  )
  function clear() {
    setQuery('')
    setFilter(null)
  }
  function play(entry: CatalogEntry) {
    select(undefined)
    Keyboard.dismiss()
    playCatalogGame(entry, saved, openGame)
  }
  async function add(entry: CatalogEntry) {
    if (saving.current || saved.has(entry.url)) return
    saving.current = true
    setBusy(true)
    setError('')
    setAdded(undefined)
    try {
      const stored = await saveGame(entry)
      setAdded(stored.id)
    } catch {
      setError(
        'Could not add ' + entry.title + '. Check your library and try again.',
      )
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  function card(entry: CatalogEntry, posterWidth?: number) {
    return (
      <CatalogCard
        key={entry.id}
        entry={entry}
        posterWidth={posterWidth}
        saved={saved.has(entry.url)}
        busy={busy}
        add={() => void add(entry)}
        play={() => play(entry)}
        details={() => {
          Keyboard.dismiss()
          setError('')
          select(entry)
        }}
      />
    )
  }
  function custom() {
    Keyboard.dismiss()
    setAdded(undefined)
    setError('')
    setAdding(true)
  }
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={{
          paddingHorizontal: space.lg,
          paddingTop: space.md,
          gap: space.xs,
        }}
      >
        <ScreenHeader
          title="Browse"
          subtitle={
            section === 'Featured'
              ? catalog.length + ' built-in games'
              : section === 'Catalogs'
                ? 'Third-party games'
                : 'Community catalog sources'
          }
          action={
            <IconButton
              label="Add custom website"
              icon="add-link"
              onPress={custom}
            />
          }
        />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {(['Featured', 'Catalogs', 'Sources'] as const).map((label) => (
            <CategoryChip
              key={label}
              label={label}
              selected={section === label}
              onPress={() => {
                Keyboard.dismiss()
                setSection(label)
              }}
            />
          ))}
        </View>
      </View>
      {section !== 'Featured' ? (
        <Community
          key={section}
          management={section === 'Sources'}
          manage={() => setSection('Sources')}
        />
      ) : (
        <FlatList<CatalogEntry | Collection>
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            gap: active ? space.sm : space.lg,
            paddingHorizontal: space.lg,
            paddingVertical: space.md,
          }}
          data={data}
          keyExtractor={(item) => ('entries' in item ? item.title : item.id)}
          ListHeaderComponent={
            <View style={{ gap: space.md }}>
              <SearchBar
                value={query}
                onChange={setQuery}
                label="Search catalog by title, description or tag"
                autoFocus={false}
              />
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: space.sm }}
              >
                <CategoryChip
                  label="Collections"
                  selected={!active}
                  onPress={clear}
                />
                {(['All games', 'Daily puzzles', ...categories] as const).map(
                  (label) => (
                    <CategoryChip
                      key={label}
                      label={label}
                      selected={label === active}
                      onPress={() => setFilter(label)}
                    />
                  ),
                )}
              </ScrollView>
              {!!notice && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[type.body, { color: colors.success }]}
                >
                  {notice.title} added to your library.
                </Text>
              )}
              {!!error && (
                <Text
                  accessibilityRole="alert"
                  style={[type.body, { color: colors.error }]}
                >
                  {error}
                </Text>
              )}
              {active && <SectionHeader title={active + ' · ' + data.length} />}
            </View>
          }
          renderItem={({ item }) =>
            'entries' in item ? (
              <View style={{ gap: space.md }}>
                <SectionHeader title={item.title} />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: space.md }}
                >
                  {item.entries.map((entry) => card(entry, cardWidth))}
                </ScrollView>
              </View>
            ) : (
              card(item)
            )
          }
          ListEmptyComponent={
            <EmptyState
              icon="search-off"
              title="No games found"
              message="Try another name, tag or category."
              action={{ label: 'Clear filters', onPress: clear }}
            />
          }
          ListFooterComponent={
            <View style={{ gap: space.md, marginTop: space.sm }}>
              <ActionButton
                label="Add custom website"
                icon="add-link"
                primary={false}
                onPress={custom}
              />
            </View>
          }
        />
      )}
      {selected && (
        <GameDetailsSheet
          entry={selected}
          saved={saved.has(selected.url)}
          error={error}
          busy={busy}
          add={() => void add(selected)}
          play={() => play(selected)}
          close={() => select(undefined)}
        />
      )}
      {adding && (
        <AddGameModal
          onClose={() => setAdding(false)}
          onSaved={(game, playNow) => {
            setAdding(false)
            setAdded(game.id)
            if (playNow) openGame(game)
          }}
        />
      )}
    </SafeAreaView>
  )
}
