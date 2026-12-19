import { expect, it, jest } from '@jest/globals'
import { act } from 'react'
import { Linking } from 'react-native'
import type { WebView } from 'react-native-webview'
import { createRoot } from 'test-renderer'
import { usePlayer, type Player } from './usePlayer'

jest.mock('expo-router', () => ({ useFocusEffect: () => {} }))
jest.mock('../blocking/useBlocking', () => ({
  useBlocking: () => ({ events: {}, clearPage: () => {} }),
}))
it('keeps a working page on resource errors, handles redirects and only retries or hands off on demand', async () => {
  const root = createRoot()
  const reload = jest.fn()
  const ref = { current: { reload } as unknown as WebView<unknown> }
  const external = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  let player!: Player
  function Harness() {
    player = usePlayer(ref, 'https://timeguessr.com/', undefined, () => {})
    return null
  }
  function http(url: string, isForMainFrame?: boolean) {
    player.events.onHttpError!({
      nativeEvent: { statusCode: 503, url, isForMainFrame },
    } as unknown as Parameters<NonNullable<Player['events']['onHttpError']>>[0])
  }
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  try {
    await act(async () => root.render(<Harness />))
    const initial = player.source
    await act(async () => http('https://assets.timeguessr.com/icon.png', false))
    expect(player.failed).toBe('')
    expect(player.hostname).toBe('timeguessr.com')
    await act(async () => http('https://example.org/redirected'))
    expect(player.failed).toContain('503')
    expect(player.hostname).toBe('example.org')
    expect(player.launchUrl).toBe('https://timeguessr.com/')
    expect(player.httpStatus).toBe(503)
    await act(async () => http('https://example.org/script', false))
    // Android can emit a completed history notification after the HTTP error.
    await act(async () =>
      player.events.onLoadStart!({
        nativeEvent: { loading: false, url: 'https://example.org/redirected' },
      } as unknown as Parameters<
        NonNullable<Player['events']['onLoadStart']>
      >[0]),
    )
    expect(player.failed).toContain('503')
    await act(async () => player.setMenu(true))
    expect(player.menu).toBe(true)
    await act(async () => player.setMenu(false))
    expect(player.failed).toContain('503')
    expect(reload).not.toHaveBeenCalled()
    expect(external).not.toHaveBeenCalled()
    await act(async () => player.browser())
    expect(external).toHaveBeenCalledWith('https://example.org/redirected')
    await act(async () => player.refresh())
    expect(reload).toHaveBeenCalledTimes(1)
    expect(player.failed).toBe('')
    expect(player.source).toBe(initial)
    expect(player.generation).toBe(0)
    expect(player.httpStatus).toBeUndefined()
  } finally {
    await act(async () => root.unmount())
    external.mockRestore()
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  }
})
