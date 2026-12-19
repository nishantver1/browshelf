import { expect, it, jest } from '@jest/globals'
import { act } from 'react'
import { Linking } from 'react-native'
import { createRoot } from 'test-renderer'
import { readFileSync } from 'node:fs'
import PlayerRoute from '../../app/player'
import { catalog } from '../catalog/catalog'
import { parseCatalog } from '../catalogs/validation'
import { websiteUrl } from '../../shared/websiteUrl'

const mockParams = { title: '', url: '' }
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({}),
}))
jest.mock('../library/LibraryProvider', () => ({
  useLibrary: () => ({ games: [] }),
}))
jest.mock('./GamePlayer', () => ({ GamePlayer: 'EmbeddedGame' }))
jest.mock('@expo/vector-icons/MaterialIcons', () => 'Icon')

const official = parseCatalog(
  readFileSync('fixtures/catalogs/official.json', 'utf8'),
)

it.each([
  ['Featured', catalog],
  ['Community', official.games],
] as const)(
  'opens all %s games in the integrated player without handing off to Android',
  async (_name, games) => {
    const root = createRoot()
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    try {
      for (const { title, url } of games) {
        Object.assign(mockParams, { title, url })
        await act(async () => root.render(<PlayerRoute />))
        const players = root.container.queryAll(
          (node) => node.type === 'EmbeddedGame',
        )
        expect(players).toHaveLength(1)
        expect(players[0].props.url).toBe(websiteUrl(url))
      }
      expect(open).not.toHaveBeenCalled()
    } finally {
      await act(async () => root.unmount())
      open.mockRestore()
      Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
    }
  },
)
