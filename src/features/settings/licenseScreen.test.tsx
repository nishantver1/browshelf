import { expect, it, jest } from '@jest/globals'
import { act } from 'react'
import { createRoot } from 'test-renderer'
import { NativeModules } from 'react-native'
import LicenseScreen from '../../app/licenses'
import { ThemeProvider } from '../../theme/ThemeProvider'

jest.mock('expo-router', () => ({ useRouter: () => ({ back: () => {} }) }))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
}))
jest.mock('../../components/Controls', () => ({ IconButton: 'Button' }))
it('reads a bundled notice on demand and opens its text without a network request', async () => {
  const root = createRoot()
  const read = jest.fn(
    async () => '===== Example license =====\n\nA local license body',
  )
  NativeModules.BrowShelfLicenses = { read }
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  try {
    await act(async () =>
      root.render(
        <ThemeProvider mode="dark" setMode={() => {}}>
          <LicenseScreen />
        </ThemeProvider>,
      ),
    )
    expect(read).toHaveBeenCalledTimes(1)
    const results = root.container.queryAll(
      (n) =>
        n.props.children === 'Example license' &&
        typeof n.props.onPress === 'function',
    )
    expect(results.length).toBeGreaterThan(0)
    await act(async () => {
      results[0].props.onPress()
    })
    expect(
      root.container.queryAll(
        (n) => n.props.children === 'A local license body',
      ).length,
    ).toBeGreaterThan(0)
  } finally {
    await act(async () => root.unmount())
    delete NativeModules.BrowShelfLicenses
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  }
})
