import { Sheet } from '../../components/Sheet'
import { ReportButton } from '../community/ReportButton'
import { useMemo, useState, useRef, useEffect } from 'react'
import { FlatList, Keyboard, ScrollView, Text, View } from 'react-native'
import {
  ActionButton,
  CategoryChip,
  IconButton,
} from '../../components/Controls'
import { EmptyState } from '../../components/EmptyState'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type } from '../../theme/tokens'
import {
  communityGames,
  toggleSelection,
  type Entry,
} from '../catalogs/discovery'
import type { Source } from '../catalogs/types'
import { useLibrary } from '../library/LibraryProvider'
import { SearchBar } from '../library/SearchBar'

import { CommunityCard, Artwork } from './CommunityCard'
type Panel = 'category' | 'source' | 'review' | Entry
export function CommunityGames({
  sources,
  manage,
}: {
  sources: Source[]
  manage: () => void
}) {
  const { colors } = useTheme()
  const { games, saveGame } = useLibrary()
  const saved = useMemo(() => new Set(games.map((g) => g.url)), [games])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [url, setUrl] = useState('')
  const [panel, setPanel] = useState<Panel>()
  const [selected, select] = useState<Entry[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const saving = useRef(false)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])
  const enabled = useMemo(() => sources.filter((s) => s.enabled), [sources])
  const categories = useMemo(
    () =>
      Array.from(
        new Set(enabled.flatMap((s) => s.catalog.games.map((g) => g.category))),
      ).sort(),
    [enabled],
  )
  const rows = useMemo(
    () => communityGames(enabled, query, category, url),
    [enabled, query, category, url],
  )
  const pending = selected.filter((entry) => !saved.has(entry.game.url))
  const muted = [type.label, { color: colors.muted }]
  const body = [type.body, { color: colors.text }]
  function open(value?: Panel) {
    if (saving.current) return
    Keyboard.dismiss()
    setPanel(value)
    setError('')
    setMessage('')
  }
  async function save(entries: Entry[]) {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    let count = 0
    try {
      for (const entry of entries) {
        if (!live.current) return
        if (saved.has(entry.game.url)) continue
        await saveGame(entry.game)
        count++
      }
      if (live.current) {
        select((previous) =>
          previous.filter(
            (item) =>
              !entries.some((entry) => entry.game.url === item.game.url),
          ),
        )
        setMessage('Added to Library · ' + count)
        setPanel(undefined)
      }
    } catch {
      if (live.current)
        setError(
          'Could not finish saving. Check your Library and available storage. Previously saved games are kept.',
        )
    } finally {
      saving.current = false
      if (live.current) setBusy(false)
    }
  }
  if (!enabled.length)
    return (
      <ScrollView contentContainerStyle={{ padding: space.lg }}>
        <EmptyState
          icon="collections-bookmark"
          title="No enabled catalogs"
          message="Add or enable a community source to browse its cached games here."
          action={{ label: 'Manage sources', onPress: manage }}
        />
      </ScrollView>
    )
  const details = typeof panel === 'object' ? panel : undefined
  const reviewing = panel === 'review'
  const filter = panel === 'category' || panel === 'source'
  const choices = panel === 'category' ? categories : enabled.map((s) => s.url)
  const target = enabled.find((s) => s.url === url)
  return (
    <>
      <FlatList
        data={rows}
        keyExtractor={(e) => e.source.catalog.id + ':' + e.game.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: space.lg, gap: space.sm }}
        ListHeaderComponent={
          <View style={{ gap: space.sm }}>
            <SearchBar
              value={query}
              onChange={setQuery}
              label="Search community games by title, description or tag"
              autoFocus={false}
            />
            <View
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}
            >
              <CategoryChip
                icon="category"
                label={category || 'All categories'}
                selected={!!category}
                onPress={() => open('category')}
              />
              <CategoryChip
                icon="source"
                label={target?.catalog.name || 'All sources'}
                selected={!!target}
                onPress={() => open('source')}
              />
            </View>
            <Text style={muted}>
              {rows.length} cached games ·{' '}
              {target ? target.url : enabled.length + ' enabled sources'}
            </Text>
            {!!message && (
              <Text
                accessibilityLiveRegion="polite"
                style={[type.body, { color: colors.success }]}
              >
                {message}
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="search-off"
            title="No games found"
            message="Try another search, category or source."
            action={{
              label: 'Clear filters',
              onPress: () => {
                setQuery('')
                setUrl('')
                setCategory('')
              },
            }}
          />
        }
        renderItem={({ item }) => (
          <CommunityCard
            item={item}
            inLibrary={saved.has(item.game.url)}
            marked={pending.some((e) => e.game.url === item.game.url)}
            limitReached={pending.length >= 25}
            details={() => open(item)}
            toggle={() => select(toggleSelection(pending, item))}
          />
        )}
      />
      {!!pending.length && (
        <View
          style={{
            padding: space.sm,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
          }}
        >
          <View style={{ flex: 1 }}>
            <ActionButton
              label={'Review selection · ' + pending.length + ' / 25'}
              onPress={() => open('review')}
            />
          </View>
          <IconButton
            icon="close"
            label="Clear selection"
            onPress={() => select([])}
          />
        </View>
      )}
      {filter && (
        <Sheet
          title={panel === 'category' ? 'Category' : 'Catalog source'}
          close={() => open()}
        >
          <FlatList
            data={['', ...choices]}
            keyExtractor={(item) => item}
            renderItem={({ item }) => {
              const source =
                panel === 'source'
                  ? enabled.find((s) => s.url === item)
                  : undefined
              return (
                <CategoryChip
                  selected={item === (panel === 'category' ? category : url)}
                  label={
                    source
                      ? source.catalog.name + ' · ' + source.url
                      : item ||
                        (panel === 'category'
                          ? 'All categories'
                          : 'All sources')
                  }
                  onPress={() => {
                    if (panel === 'category') setCategory(item)
                    else setUrl(item)
                    open()
                  }}
                />
              )
            }}
          />
        </Sheet>
      )}
      {(details || reviewing) && (
        <Sheet
          title={details?.game.title ?? 'Review selected games'}
          close={() => open()}
        >
          <ScrollView contentContainerStyle={{ gap: space.md }}>
            {details && (
              <>
                <Artwork {...details} />
                <Text style={[type.title, { color: colors.primary }]}>
                  {details.game.category}
                  {details.game.daily ? ' · Daily puzzle' : ''}
                </Text>
                <Text style={body}>{details.game.description}</Text>
                {!!details.game.tags?.length && (
                  <Text style={muted}>{details.game.tags.join(' · ')}</Text>
                )}
              </>
            )}
            {(details ? [details] : pending).map(({ game, source }) => (
              <View key={game.url} style={{ gap: space.xs }}>
                {reviewing && (
                  <Text style={[type.title, { color: colors.text }]}>
                    {game.title}
                  </Text>
                )}
                <Text selectable style={body}>
                  {game.url}
                </Text>
                <Text style={muted}>
                  Third-party source · {source.catalog.name} by{' '}
                  {source.catalog.author}
                </Text>
                <Text selectable style={muted}>
                  {source.url}
                </Text>
              </View>
            ))}
            {!!error && (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[type.body, { color: colors.error }]}
              >
                {error}
              </Text>
            )}
            {details && saved.has(details.game.url) ? (
              <Text style={[type.title, { color: colors.success }]}>
                In Library
              </Text>
            ) : (
              <ActionButton
                disabled={busy}
                icon="playlist-add"
                label={
                  busy
                    ? 'Adding…'
                    : details
                      ? 'Add to Library'
                      : 'Confirm and add ' + pending.length + ' games'
                }
                onPress={() => void save(details ? [details] : pending)}
              />
            )}
            {details && <ReportButton gameUrl={details.game.url} />}
          </ScrollView>
        </Sheet>
      )}
    </>
  )
}
