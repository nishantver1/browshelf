import { it, expect, jest } from '@jest/globals'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { act, useState } from 'react'
import { createRoot } from 'test-renderer'
import { initialize } from '../../database/database'
import {
  repository,
  type Details,
  type StoredGame,
} from '../../database/repository'
import { adapter } from '../../database/testAdapter'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { catalogRepository } from '../catalogs/repository'
import { parseCatalog } from '../catalogs/validation'
import { CommunityGames } from './CommunityGames'

jest.mock('../../components/Controls', () => ({
  IconButton: 'Button',
  ActionButton: 'Button',
  CategoryChip: 'Button',
}))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
}))
jest.mock('@expo/vector-icons/MaterialIcons', () => 'Icon')
let mockLibrary: {
  games: StoredGame[]
  saveGame: (details: Details) => Promise<void>
}
jest.mock('../library/LibraryProvider', () => ({
  useLibrary: () => mockLibrary,
}))
it('reviews individual and bulk destinations, updates indicators and preserves independent Library copies', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const root = createRoot()
  const sqlite = new DatabaseSync(':memory:')
  try {
    const db = adapter(sqlite)
    await initialize(db)
    const repo = catalogRepository(db)
    const library = repository(db)
    const games = await library.all()
    const sample = parseCatalog(
      readFileSync('fixtures/catalogs/sample.json', 'utf8'),
    )
    const source = await repo.store('https://sample.example.org/list', sample, {
      etag: null,
      modified: null,
    })
    function Harness() {
      const [saved, update] = useState(games)
      mockLibrary = {
        games: saved,
        saveGame: async (details) => {
          const added = await library.add(details)
          update((old) => [...old, added])
        },
      }
      return (
        <ThemeProvider mode="light" setMode={() => {}}>
          <CommunityGames sources={[source]} manage={() => {}} />
        </ThemeProvider>
      )
    }
    await act(async () => root.render(<Harness />))
    function button(label: string) {
      return root.container.queryAll((n) => n.props.label === label)[0]
    }
    async function press(label: string) {
      await act(async () => {
        button(label).props.onPress()
      })
    }
    const [starter, one, two, three] = sample.games
    expect(button('Select ' + starter.title)).toBeUndefined()
    await press('Select ' + one.title)
    await press('Select ' + two.title)
    await press('Review selection · 2 / 25')
    expect(await library.all()).toEqual(games)
    expect(
      root.container.queryAll(
        (n) => n.props.selectable && n.children.includes(one.url),
      ),
    ).toHaveLength(1)
    await press('Confirm and add 2 games')
    expect(button('Select ' + one.title)).toBeUndefined()
    expect(await library.all()).toHaveLength(games.length + 2)
    const row = root.container.queryAll((n) =>
      n.props.accessibilityLabel?.startsWith('Details for ' + three.title),
    )[0]
    await act(async () => {
      row.props.onClick()
    })
    await press('Report game')
    expect(button('Open draft on GitHub')).toBeDefined()
    await press('Cancel')
    await press('Add to Library')
    await repo.remove(source.url)
    expect((await library.all()).map((g) => g.url)).toEqual([
      ...games.map((g) => g.url),
      one.url,
      two.url,
      three.url,
    ])
  } finally {
    await act(async () => root.unmount())
    sqlite.close()
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  }
})
