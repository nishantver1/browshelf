import { expect, it } from '@jest/globals'
import { redirectSystemPath } from '../../app/+native-intent'

it('routes cold and warm production intents to Library without forwarding parameters', () => {
  const previous = __DEV__
  try {
    Object.assign(globalThis, { __DEV__: false })
    for (const initial of [true, false]) {
      expect(
        redirectSystemPath({
          initial,
          path: 'browshelf://player?url=https://example.org&title=Library',
        }),
      ).toBe('/')
    }
  } finally {
    Object.assign(globalThis, { __DEV__: previous })
  }
})
