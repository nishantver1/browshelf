import type { BulkAction } from '../../database/bulk'
import { act } from 'react'
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals'
import { Alert, BackHandler } from 'react-native'
import { createRoot } from 'test-renderer'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { LibraryScreen } from './LibraryScreen'
jest.mock('react-native/Libraries/Components/Pressable/Pressable', () => ({
  default: 'Pressable',
  __esModule: true,
}))

jest.mock('expo-router', () => ({
  useFocusEffect: jest.requireActual<typeof import('react')>('react').useEffect,
}))
jest.mock('@expo/vector-icons/MaterialIcons', () => 'Icon')
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
}))
jest.mock('../../components/Controls', () => ({
  IconButton: 'Button',
  CategoryChip: 'Button',
  ActionButton: 'Button',
  FloatingActionButton: 'Add',
}))
jest.mock('./GameMenu', () => ({ GameMenu: 'ManageMenu' }))
jest.mock('./AddGameModal', () => ({ AddGameModal: 'AddModal' }))
jest.mock('./LibraryProvider', () => ({ useLibrary: () => mockLibrary }))
const games = ['Alpha', 'Beta', 'Gamma'].map((title, i) => ({
  title,
  id: title,
  category: i === 2 ? 'Music' : 'Word',
  url: 'https://example.org/' + i,
}))
const bulk = jest.fn(async (_ids: string[], _action: BulkAction) => ({
  affected: 1,
  skipped: 0,
  synced: true,
}))
const mockLibrary = { layout: 'grid', games, reminders: { items: [] }, bulk }
let root: ReturnType<typeof createRoot>
const open = jest.fn()
const render = async () => {
  await act(async () =>
    root.render(
      <ThemeProvider mode="dark" setMode={() => {}}>
        <LibraryScreen openGame={open} />
      </ThemeProvider>,
    ),
  )
}
function find(label: string) {
  return root.container.queryAll(
    (n) => n.props.label === label || n.props.accessibilityLabel === label,
  )[0]
}
async function press(label: string) {
  await act(async () => {
    find(label).props.onPress()
  })
}
async function start() {
  await act(async () => {
    find('Play Alpha, Word').props.onLongPress()
  })
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  root = createRoot()
  mockLibrary.games = games
  mockLibrary.layout = 'grid'
  jest.clearAllMocks()
  jest.spyOn(Alert, 'alert').mockImplementation(() => {})
})
afterEach(async () => {
  await act(async () => root.unmount())
  jest.restoreAllMocks()
})
it.each(['grid', 'list'])(
  'selects without launching and restores normal actions in %s',
  async (layout) => {
    mockLibrary.layout = layout
    await render()
    expect(find('Manage Alpha')).toBeDefined()
    await start()
    expect(find('Manage Alpha')).toBeUndefined()
    expect(find('Deselect Alpha, Word').props.accessibilityState.checked).toBe(
      true,
    )
    await press('Select Beta, Word')
    await press('Deselect Alpha, Word')
    await press('Deselect all')
    expect(find('Bulk actions').props.disabled).toBe(true)
    expect(open).not.toHaveBeenCalled()
    await press('Close selection')
    await press('Play Alpha, Word')
    expect(open).toHaveBeenCalledWith(games[0])
  },
)
it('handles Android Back only while selecting', async () => {
  const listener = jest.spyOn(BackHandler, 'addEventListener')
  await render()
  await start()
  const back = listener.mock.calls.at(-1)![1]
  await act(async () => {
    expect(back({ type: 'hardwareBackPress', timeStamp: 0 })).toBe(true)
  })
  expect(find('Bulk actions')).toBeUndefined()
})
it('selects filtered results, preserves sorting and drops hidden selections', async () => {
  await render()
  await start()
  await press('Word')
  await press('Select all visible games')
  await press('Added order')
  expect(find('Deselect Beta, Word')).toBeDefined()
  await press('Search library')
  await act(async () => {
    root.container
      .queryAll((n) => n.props.placeholder === 'Search games')[0]
      .props.onChangeText('Bet')
  })
  await press('Close search')
  await press('All games')
  await press('Bulk actions')
  await press('Change category')
  await act(async () => find('Category name').props.onChangeText(' Anime '))
  await press('Apply category')
  expect(bulk).toHaveBeenCalledWith(['Beta'], {
    kind: 'category',
    value: 'Anime',
  })
})
it('requires confirmation, supports cancellation and rejects repeated submits', async () => {
  await render()
  await start()
  await press('Select all visible games')
  await press('Bulk actions')
  await press('Delete selected games')
  await press('Cancel')
  expect(bulk).not.toHaveBeenCalled()
  await press('Bulk actions')
  await press('Delete selected games')
  const confirm = find('Delete 3 games').props.onPress
  await act(async () => {
    await Promise.all([confirm(), confirm()])
  })
  expect(bulk).toHaveBeenCalledTimes(1)
  expect(bulk).toHaveBeenCalledWith(['Alpha', 'Beta', 'Gamma'], {
    kind: 'delete',
  })
})
it('keeps selection on failure and explains skipped reminders on retry', async () => {
  await render()
  await start()
  await press('Select all visible games')
  await press('Bulk actions')
  bulk.mockRejectedValueOnce(Error('db'))
  await press('Enable existing reminders')
  expect(Alert.alert).toHaveBeenCalledWith('Changes failed', expect.any(String))
  bulk.mockResolvedValueOnce({ affected: 1, skipped: 2, synced: false })
  await press('Enable existing reminders')
  expect(Alert.alert).toHaveBeenCalledWith(
    'Partially complete',
    expect.stringContaining('Skipped 2 games'),
  )
  expect(find('Bulk actions')).toBeUndefined()
})
it('offers no selection actions on an empty shelf', async () => {
  mockLibrary.games = []
  await render()
  expect(find('Bulk actions')).toBeUndefined()
})
it('selects only visible category matches and handles schedules missing for every game', async () => {
  await render()
  await press('Word')
  await start()
  await press('Select all visible games')
  await press('Bulk actions')
  bulk.mockResolvedValueOnce({ affected: 0, skipped: 2, synced: true })
  await press('Disable existing reminders')
  expect(bulk).toHaveBeenCalledWith(['Alpha', 'Beta'], {
    kind: 'reminder',
    value: false,
  })
  expect(Alert.alert).toHaveBeenCalledWith(
    'No changes',
    expect.stringContaining('Skipped 2 games'),
  )
})
