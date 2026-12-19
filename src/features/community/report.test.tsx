import { GamePlayer } from '../player/GamePlayer'
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals'
import { act } from 'react'
import { Linking } from 'react-native'
import { createRoot } from 'test-renderer'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { ReportButton } from './ReportButton'
import { CommunityLinks } from './CommunityLinks'
import {
  project,
  issueDraft,
  openGitHub,
  publicTitle,
  reasons,
  type Kind,
} from './report'
import publicGames from './publicGames.json'
import { readFileSync } from 'node:fs'
import { parseCatalog } from '../catalogs/validation'
import { URL } from 'react-native-url-polyfill'

jest.mock('../../components/Controls', () => ({
  ActionButton: 'Button',
  CategoryChip: 'Chip',
  IconButton: 'IconButton',
}))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
}))
const url = 'https://timeguessr.com/'
let root: ReturnType<typeof createRoot>
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  root = createRoot()
  jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(undefined)
})
afterEach(async () => {
  await act(async () => root.unmount())
  jest.restoreAllMocks()
  Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
})
async function render(community = false) {
  await act(async () =>
    root.render(
      <ThemeProvider mode="dark" setMode={() => {}}>
        {community ? (
          <CommunityLinks />
        ) : (
          <ReportButton
            gameUrl={url}
            initial="WebView loading failure"
            status={503}
          />
        )}
      </ThemeProvider>,
    ),
  )
}
function control(label: string) {
  return root.container.queryAll((n) => n.props.label === label)[0]
}
async function press(label: string) {
  await act(async () => {
    control(label).props.onPress()
  })
}
it('uses the reviewed public title index and excludes unrecognized game metadata', () => {
  const games = parseCatalog(
    readFileSync('fixtures/catalogs/official.json', 'utf8'),
  ).games
  expect(publicGames).toEqual(
    Object.fromEntries(games.map((g) => [g.url, g.title])),
  )
  expect(publicTitle(url)).toBe('TimeGuessr')
  for (const key of [
    'http://127.0.0.1/private',
    'https://token@timeguessr.com/',
    'https://host.internal/game',
    url + '?key=token',
    url + '#account',
    url + 'user/session',
    'file:///local',
    'https://example.com/game',
    '__proto__',
    'constructor',
  ]) {
    expect(issueDraft('Other issue', key)).toEqual(issueDraft('Other issue'))
  }
  const untrusted = {
    gameUrl: url,
    title: 'Secret Library title',
    cookies: 'token',
    history: ['https://private/'],
    reminders: [1],
    statistics: 100,
    credentials: 'pass',
  }
  expect(issueDraft('Other issue', untrusted as unknown as string)).toEqual(
    issueDraft('Other issue'),
  )
  expect(() => issueDraft('bad&labels=admin' as Kind)).toThrow('Unknown')
  expect(issueDraft('Other issue', url, 700).body).not.toContain('HTTP')
})
it.each([...reasons, 'Suggest a game'] as const)(
  'encodes only a title and body for %s',
  (kind) => {
    const draft = issueDraft(kind, url)
    const target = new URL(draft.url)
    expect(target.origin + target.pathname).toBe(project + '/issues/new')
    expect([...target.searchParams.keys()]).toEqual(['title', 'body'])
    expect(target.searchParams.get('title')).toBe(draft.title)
    expect(target.searchParams.get('body')).toBe(draft.body)
    expect(draft.url).toContain('%0A')
    expect(draft.body).not.toContain(url)
    if (kind === 'Suggest a game')
      expect(draft.title).not.toContain('TimeGuessr')
    else expect(draft.url).toContain('%E2%80%94')
  },
)
it('requires confirmation, starts with diagnostics off and cancels without a handoff', async () => {
  await render()
  await press('Report game')
  expect(control('Include HTTP 503').props.selected).toBe(false)
  await press('Include HTTP 503')
  await press('Cancel')
  expect(Linking.openURL).not.toHaveBeenCalled()
  await press('Report game')
  await press('Incorrect URL')
  expect(Linking.openURL).not.toHaveBeenCalled()
  await press('Open draft on GitHub')
  expect(Linking.openURL).toHaveBeenCalledTimes(1)
  expect(Linking.openURL).toHaveBeenCalledWith(
    issueDraft('Incorrect URL', url).url,
  )
})
it('shows an external failure, includes only approved status and permits manual retry', async () => {
  jest
    .mocked(Linking.openURL)
    .mockRejectedValueOnce(new Error('sensitive platform detail'))
  await render()
  await press('Report game')
  await press('Include HTTP 503')
  await press('Open draft on GitHub')
  expect(
    root.container.queryAll((n) => n.props.accessibilityRole === 'alert')
      .length,
  ).toBeGreaterThan(0)
  expect(Linking.openURL).toHaveBeenCalledTimes(1)
  expect(Linking.openURL).toHaveBeenCalledWith(
    issueDraft('WebView loading failure', url, 503).url,
  )
  await press('Open draft on GitHub')
  expect(Linking.openURL).toHaveBeenCalledTimes(2)
  expect(control('Open draft on GitHub')).toBeUndefined()
})
it('opens community drafts locally and limits navigation to the intended GitHub repository', async () => {
  await render(true)
  for (const label of [
    'Suggest a game',
    'Report a broken game',
    'Report WebView compatibility issues',
  ]) {
    await press(label)
    await press('Cancel')
  }
  for (const target of [
    'javascript:alert(1)',
    'https://github.com.evil.test/',
    'https://github.com/other/repo/issues/new',
    project + '/issues/new?labels=test',
  ]) {
    expect(await openGitHub(target)).toBe(false)
  }
  expect(Linking.openURL).not.toHaveBeenCalled()
  await press('Contribute on GitHub')
  await press('View contribution guidelines')
  expect(Linking.openURL).toHaveBeenCalledWith(project)
  expect(Linking.openURL).toHaveBeenCalledWith(
    project + '/blob/main/CONTRIBUTING.md',
  )
})

jest.mock('expo-router', () => ({ useFocusEffect: () => {} }))
jest.mock('../blocking/useBlocking', () => ({
  useBlocking: () => ({
    events: {},
    clearPage: () => {},
    policy: { popups: false },
  }),
}))
jest.mock('../blocking/BlockingMenu', () => ({ BlockingMenu: () => null }))
jest.mock('../player/PlayerToolbar', () => ({ PlayerToolbar: () => null }))
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }))

it('reports a 503 from recovery and the menu without sharing redirects or saved titles', async () => {
  await act(async () =>
    root.render(
      <ThemeProvider mode="light" setMode={() => {}}>
        <GamePlayer title="Private game" url={url} close={() => {}} />
      </ThemeProvider>,
    ),
  )
  const web = root.container.queryAll((n) => !!n.props.onHttpError)[0]
  await act(async () => {
    web.props.onHttpError({
      nativeEvent: {
        statusCode: 503,
        isForMainFrame: true,
        url: 'https://example.org/?token=private',
      },
    })
  })
  await press('Report WebView issue')
  await press('Include HTTP 503')
  await press('Open draft on GitHub')
  expect(Linking.openURL).toHaveBeenCalledWith(
    issueDraft('WebView loading failure', url, 503).url,
  )
  await press('Content blocking and options')
  await press('Report game')
  await press('Cancel')
  expect(Linking.openURL).toHaveBeenCalledTimes(1)
  expect(control('Retry')).toBeDefined()
})
