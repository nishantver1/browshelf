import type { BulkAction } from '../../database/bulk'
import { backupEngine } from '../backup/engine'
import { catalogRepository } from '../catalogs/repository'
import { reminderStore } from '../../database/reminders'
import { useReminders } from '../reminders/useReminders'
import { statisticsStore } from '../../database/statistics'
import {
  statisticsService,
  useStatisticsFlush,
  type StatisticsService,
} from '../blocking/statistics'
import { useLists } from '../blocking/lists'
import type { BlockingSettings, Override } from '../blocking/preferences'
import { SplashScreen } from 'expo-router'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { Alert, ActivityIndicator } from 'react-native'
import { EmptyState } from '../../components/EmptyState'
import { Screen } from '../../components/Screen'
import { openLibrary } from '../../database/database'
import {
  repository,
  type Details,
  type StoredGame,
  type PlayerPreferences,
} from '../../database/repository'
import { ThemeProvider } from '../../theme/ThemeProvider'
import type { ThemeMode } from '../../theme/tokens'
import type { Game, LibraryLayout } from './library'

void SplashScreen.preventAutoHideAsync()
async function load() {
  const db = await openLibrary()
  const repo = repository(db)
  return {
    repo,
    db,
    reminders: reminderStore(db),
    store: statisticsStore(db),
    blocking: await repo.blocking(),
    ...(await repo.preferences()),
    games: await repo.all(),
  }
}
type Initial = Awaited<ReturnType<typeof load>>
const LibraryContext = createContext<{
  backups: ReturnType<typeof backupEngine>
  catalogs: ReturnType<typeof catalogRepository>
  reminders: ReturnType<typeof useReminders>
  statistics: StatisticsService
  lists: ReturnType<typeof useLists>
  blocking: BlockingSettings
  changeBlocking: (
    change: (current: BlockingSettings) => BlockingSettings,
  ) => Promise<void>
  setOverride: (id: string, value: Override) => Promise<void>
  games: StoredGame[]
  layout: LibraryLayout
  setLayout: (value: LibraryLayout) => void
  saveGame: (details: Details, id?: string) => Promise<StoredGame>
  toggleFavourite: (id: string) => void
  bulk: (
    ids: string[],
    action: BulkAction,
  ) => Promise<{ affected: number; skipped: number; synced: boolean }>
  remove: (id: string) => Promise<void>
  savePlayer: (id: string, prefs: PlayerPreferences) => Promise<void>
  played: (game: Game) => void
} | null>(null)

export function LibraryProvider({ children }: PropsWithChildren) {
  const [initial, setInitial] = useState<Initial>()
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    load().then(
      (data) => {
        if (active) setInitial(data)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [attempt])
  useEffect(() => {
    if (initial || failed) SplashScreen.hide()
  }, [initial, failed])
  if (initial) return <Shelf initial={initial}>{children}</Shelf>
  if (!failed)
    return (
      <ActivityIndicator
        accessibilityLabel="Opening library"
        style={{ flex: 1 }}
      />
    )
  return (
    <ThemeProvider mode="system" setMode={() => {}}>
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Unable to open your library"
          message="Check free storage and make sure BrowShelf is up to date. Your database has not been reset."
          action={{
            label: 'Retry',
            onPress: () => {
              setFailed(false)
              setAttempt((value) => value + 1)
            },
          }}
        />
      </Screen>
    </ThemeProvider>
  )
}

function Shelf({ initial, children }: PropsWithChildren<{ initial: Initial }>) {
  const { repo } = initial
  const [blocking, setBlocking] = useState(initial.blocking)
  const lists = useLists(blocking)
  const [games, setGames] = useState(initial.games)
  const [layout, setLayout] = useState(initial.layout)
  const [mode, setMode] = useState(initial.theme)
  const queue = useRef(Promise.resolve())
  const enqueue = useCallback(function enqueue<T>(task: () => Promise<T>) {
    const result = queue.current.then(task)
    queue.current = result.then(
      () => {},
      () => {},
    )
    return result
  }, [])
  const backups = useMemo(
    () => backupEngine(initial.db, enqueue),
    [initial.db, enqueue],
  )
  const catalogs = useMemo(
    () => catalogRepository(initial.db, enqueue),
    [initial.db, enqueue],
  )
  const reminders = useReminders(initial.reminders, enqueue)
  const statistics = useMemo(
    () => statisticsService(initial.store, enqueue),
    [initial.store, enqueue],
  )
  useStatisticsFlush(statistics)
  function attempt(task: () => Promise<void>) {
    enqueue(task).catch(() =>
      Alert.alert(
        'Change could not be saved',
        'Check available storage and try again.',
        [{ text: 'Cancel' }, { text: 'Retry', onPress: () => attempt(task) }],
      ),
    )
  }
  function replace(game: StoredGame) {
    setGames((current) =>
      current.map((item) => (item.id === game.id ? game : item)),
    )
  }
  function saveGame(details: Details, id?: string) {
    return enqueue(async () => {
      if (id !== undefined) {
        const game = await repo.update(id, details)
        await reminders.sync()
        replace(game)
        return game
      }
      const game = await repo.add(details)
      setGames((current) => [...current, game])
      return game
    })
  }
  function bulk(ids: string[], action: BulkAction) {
    return enqueue(async () => {
      const result = await repo.bulk(ids, action)
      const selected = new Set(ids)
      if (action.kind === 'delete')
        setGames((current) => current.filter((g) => !selected.has(g.id)))
      else if (action.kind !== 'reminder') {
        const patch =
          action.kind === 'category'
            ? { category: action.value.trim() }
            : { favourite: action.value }
        setGames((current) =>
          current.map((g) =>
            selected.has(g.id)
              ? { ...g, ...patch, updatedAt: result.updatedAt }
              : g,
          ),
        )
      }
      const sync =
        action.kind === 'delete' ||
        (action.kind === 'reminder' && result.affected > 0)
      const synced =
        !sync ||
        (await reminders.sync(action.kind === 'reminder' && action.value))
      return { ...result, synced }
    })
  }
  function remove(id: string) {
    return enqueue(async () => {
      await repo.remove(id)
      await reminders.sync()
      setGames((current) => current.filter((item) => item.id !== id))
    })
  }
  function changeBlocking(
    change: (current: BlockingSettings) => BlockingSettings,
  ) {
    return enqueue(async () => setBlocking(await repo.updateBlocking(change)))
  }
  function setOverride(id: string, value: Override) {
    return enqueue(async () => replace(await repo.setOverride(id, value)))
  }
  function savePlayer(id: string, prefs: PlayerPreferences) {
    return enqueue(async () => replace(await repo.setPlayer(id, prefs)))
  }
  function played(game: Game) {
    // Browse can launch an unsaved featured game, even immediately after deletion.
    if ('createdAt' in game)
      attempt(async () => replace(await repo.played(game.id)))
  }
  function toggleFavourite(id: string) {
    attempt(async () => replace(await repo.toggleFavourite(id)))
  }
  function changeLayout(value: LibraryLayout) {
    attempt(async () => {
      await repo.set('layout', value)
      setLayout(value)
    })
  }
  function changeMode(value: ThemeMode) {
    attempt(async () => {
      await repo.set('theme', value)
      setMode(value)
    })
  }
  return (
    <ThemeProvider mode={mode} setMode={changeMode}>
      <LibraryContext.Provider
        value={{
          reminders,
          backups,
          catalogs,
          games,
          layout,
          setLayout: changeLayout,
          saveGame,
          toggleFavourite,
          bulk,
          remove,
          played,
          savePlayer,
          blocking,
          lists,
          statistics,
          changeBlocking,
          setOverride,
        }}
      >
        {children}
      </LibraryContext.Provider>
    </ThemeProvider>
  )
}

export function useLibrary() {
  const library = useContext(LibraryContext)
  if (!library) throw new Error('LibraryProvider is required.')
  return library
}
