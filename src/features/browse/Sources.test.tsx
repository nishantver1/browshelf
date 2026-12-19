import { afterEach, beforeEach, it, expect, jest } from '@jest/globals'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'test-renderer'
import { NativeModules, Alert } from 'react-native'
import { initialize } from '../../database/database'
import { adapter } from '../../database/testAdapter'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { catalogRepository } from '../catalogs/repository'
import { Sources } from './Sources'

jest.mock('../../components/Controls', () => ({
  IconButton: 'Button',
  ActionButton: 'Button',
}))
const body = readFileSync('fixtures/catalogs/sample.json', 'utf8')
const url = 'https://example.org/sample.json'
const download = jest.fn<() => Promise<{ status: number; body: string }>>()
const cancel = jest.fn()
let root: ReturnType<typeof createRoot>,
  sqlite: DatabaseSync,
  repo: ReturnType<typeof catalogRepository>
function button(label: string) {
  return root.container.queryAll((node) => node.props.label === label)[0]
}
async function press(label: string) {
  await act(async () => {
    button(label).props.onPress()
  })
}
function text() {
  return root.container
    .queryAll((n) => n.type === 'Text')
    .flatMap((n) => n.children)
    .filter((v) => typeof v === 'string')
    .join(' ')
}
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  NativeModules.BrowShelfCatalog = { download, cancel }
  download.mockReset().mockResolvedValue({ status: 200, body })
  cancel.mockClear()
  sqlite = new DatabaseSync(':memory:')
  const db = adapter(sqlite)
  await initialize(db)
  repo = catalogRepository(db)
  root = createRoot()
})
async function render() {
  const initial = await repo.all()
  await act(async () => {
    root.render(
      <ThemeProvider mode="dark" setMode={() => {}}>
        <Sources repo={repo} initial={initial} />
      </ThemeProvider>,
    )
  })
  if (NativeModules.BrowShelfCatalog)
    await act(async () => {
      root.container
        .queryAll((n) => n.props.accessibilityLabel === 'HTTPS catalog URL')[0]
        .props.onChangeText(url)
    })
}
afterEach(async () => {
  await act(async () => root.unmount())
  delete NativeModules.BrowShelfCatalog
  sqlite.close()
  jest.restoreAllMocks()
  Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
})
it('shows a preview, waits for confirmation, supports disabling and asks before removal', async () => {
  await render()
  await press('Preview catalog')
  expect(text()).toContain('Sample games')
  expect(await repo.all()).toHaveLength(0)
  await press('Discard preview')
  await press('Preview catalog')
  await press('Confirm and add source')
  expect(await repo.all()).toHaveLength(1)
  await press('Disable')
  expect((await repo.get(url))?.enabled).toBe(false)
  expect(button('Refresh all enabled')).toBeUndefined()
  await press('Enable')
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  await press('Remove Sample games')
  expect(await repo.all()).toHaveLength(1)
  await act(async () => {
    alert.mock.calls[0][2]?.[1].onPress?.()
  })
  expect(await repo.all()).toHaveLength(0)
})
it('shows progress, suppresses repeated submissions and cancels on unmount', async () => {
  download.mockImplementation(() => new Promise(() => {}))
  await render()
  await act(async () => {
    const start = button('Preview catalog').props.onPress
    start()
    start()
  })
  expect(download).toHaveBeenCalledTimes(1)
  expect(text()).toContain('Downloading preview')
  await act(async () => root.unmount())
  expect(cancel).toHaveBeenCalledTimes(1)
  expect(await repo.all()).toHaveLength(0)
})
it('reports offline failure without losing cached games', async () => {
  await render()
  await press('Preview catalog')
  await press('Confirm and add source')
  const source = await repo.get(url)
  download.mockRejectedValue(
    new Error('Catalog connection failed or was blocked.'),
  )
  await press('Refresh all enabled')
  expect(text()).toContain('Offline or unreachable')
  expect(text()).toContain('Using cached catalog')
  expect(await repo.get(url)).toEqual(source)
})
it('explains a missing Android bridge and hides network actions', async () => {
  delete NativeModules.BrowShelfCatalog
  await render()
  expect(text()).toContain('updated BrowShelf Android APK')
  expect(button('Preview catalog')).toBeUndefined()
})
it('continues refresh-all after an error and skips disabled sources', async () => {
  const validators = { etag: null, modified: null }
  for (const id of ['first', 'second', 'third']) {
    await repo.store(url + id, { ...JSON.parse(body), id }, validators)
  }
  await repo.setEnabled(url + 'third', false)
  const before = await repo.all()
  await render()
  download
    .mockResolvedValueOnce({ status: 500, body: '' })
    .mockResolvedValueOnce({
      status: 200,
      body: JSON.stringify({ ...JSON.parse(body), id: 'second', version: '2' }),
    })
  await press('Refresh all enabled')
  expect(download).toHaveBeenCalledTimes(2)
  const after = await repo.all()
  expect(after[0]).toEqual(before[0])
  expect(after[1].catalog.version).toBe('2')
  expect(after[2]).toEqual(before[2])
  await press('Refresh Sample games')
  expect(download).toHaveBeenCalledTimes(3)
})
it('lets users cancel a pending preview and retry invalid JSON without an installation', async () => {
  await render()
  download
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockResolvedValueOnce({ status: 200, body: '{' })
  await press('Preview catalog')
  await press('Cancel download')
  expect(cancel).toHaveBeenCalledTimes(1)
  await press('Preview catalog')
  expect(text()).toContain('Malformed catalog JSON')
  expect(await repo.all()).toEqual([])
})

it('previews the configured recommendation only on demand and checks its ID before confirmation', async () => {
  await render()
  expect(download).not.toHaveBeenCalled()
  await press('Preview official catalog')
  expect(text()).toContain('Unexpected official catalog identifier')
  expect(await repo.all()).toEqual([])
  download.mockResolvedValueOnce({
    status: 200,
    body: readFileSync('fixtures/catalogs/official.json', 'utf8'),
  })
  await press('Preview official catalog')
  expect(text()).toContain('BrowShelf Official')
  expect(text()).toContain('RECOMMENDED')
  expect(text()).toContain('71')
  expect(await repo.all()).toEqual([])
  await press('Confirm and add source')
  expect((await repo.all())[0].catalog.id).toBe('browshelf.official')
  expect(button('Preview official catalog')).toBeUndefined()
  expect(download).toHaveBeenCalledTimes(2)
})
it('keeps the recommendation inactive on redirects, offline responses and malformed data', async () => {
  await render()
  for (const status of [302, 304, 503, 200]) {
    download.mockResolvedValueOnce({ status, body: '{' })
    await press('Preview official catalog')
    expect(text()).not.toContain('RECOMMENDED')
    expect(button('Confirm and add source')).toBeUndefined()
    expect(await repo.all()).toEqual([])
  }
})
it('renders the current preview metadata and game count and prevents a second installation', async () => {
  const data = JSON.parse(body)
  data.id = 'browshelf.official'
  data.name = 'Updated collection'
  data.games = data.games.slice(0, 3)
  download.mockResolvedValueOnce({ status: 200, body: JSON.stringify(data) })
  await render()
  await press('Preview official catalog')
  expect(text()).toContain('Updated collection')
  expect(text()).toContain('3')
  expect(text()).not.toContain('71')
  await press('Confirm and add source')
  expect(button('Preview official catalog')).toBeUndefined()
  expect(download).toHaveBeenCalledTimes(1)
})

it('keeps restored subscriptions offline until a manual refresh and never claims a missing cache', async () => {
  sqlite
    .prepare(
      "INSERT INTO catalog_sources(id,url,enabled,manifest,refreshedAt) VALUES(?,?,1,'',0)",
    )
    .run('browshelf.sample', url)
  await render()
  expect(download).not.toHaveBeenCalled()
  expect(text()).toContain('Refresh to load games')
  download.mockRejectedValueOnce(new Error('Catalog connection failed.'))
  await press('Refresh all enabled')
  expect(text()).toContain('Offline or unreachable')
  expect(text()).not.toContain('Using cached catalog')
  await press('Refresh all enabled')
  expect(text()).toContain('Sample games')
  expect(text()).not.toContain('Refresh to load games')
})
