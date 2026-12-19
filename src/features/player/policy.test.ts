import { it, expect, jest } from '@jest/globals'
import {
  navigationTarget,
  backAction,
  webViewConfig,
  openExternal,
  loadFailure,
  httpFailure,
} from './policy'

it('handles a cross-origin redirect while preserving game parameters', () => {
  expect(
    navigationTarget('https://LOGIN.example.org:443/play?return=a%2Fb#level'),
  ).toBe('https://login.example.org/play?return=a%2Fb#level')
  expect(navigationTarget('http://example.com')).toBe('http://example.com/')
})
it.each([
  'intent://open',
  'javascript:alert(1)',
  'file:///local',
  'content://private',
  'data:text/html,test',
  'tel:123',
  'market://app',
  'https://user@host.test',
  '//example.com',
  'https://bad host',
  'https://@example.org',
  'https:///example.org',
  'https://example%2eorg',
])('blocks navigation and external handoff for %s', async (url) => {
  const open = jest.fn(async () => true)
  expect(navigationTarget(url)).toBeNull()
  expect(await openExternal(url, open)).toBe(false)
  expect(open).not.toHaveBeenCalled()
})
it('validates a browser handoff and handles an unavailable browser without retrying', async () => {
  const open = jest.fn<(url: string) => Promise<void>>(async () => {
    throw new Error('missing handler')
  })
  expect(await openExternal(' https://Example.com/?x=1#p ', open)).toBe(false)
  expect(open).toHaveBeenCalledWith('https://example.com/?x=1#p')
  expect(open).toHaveBeenCalledTimes(1)
})
it('restores controls before using history and exiting', () => {
  expect(backAction(true, true)).toBe('controls')
  expect(backAction(true, false)).toBe('controls')
  expect(backAction(false, true)).toBe('history')
  expect(backAction(false, false)).toBe('exit')
})
it('keeps storage and security settings consistent across browser identities', () => {
  const mobile = webViewConfig('mobile')
  const desktop = webViewConfig('desktop')
  expect(mobile.userAgent).toBeUndefined()
  expect(desktop.userAgent).toContain('X11')
  expect({ ...desktop, userAgent: undefined }).toEqual(mobile)
  expect(mobile).toMatchObject({
    domStorageEnabled: true,
    incognito: false,
    thirdPartyCookiesEnabled: false,
    mixedContentMode: 'never',
    geolocationEnabled: false,
    allowFileAccess: false,
    allowFileAccessFromFileURLs: false,
    allowUniversalAccessFromFileURLs: false,
    javaScriptCanOpenWindowsAutomatically: false,
  })
  expect(mobile).not.toHaveProperty('onMessage')
})
it.each([
  [-2, 'net::ERR_INTERNET_DISCONNECTED', 'offline'],
  [-2, 'net::ERR_NAME_NOT_RESOLVED', 'address'],
  [-11, 'SSL error', 'Do not bypass'],
  [3, 'SSL error: expired', 'secure connection'],
  [-9, '', 'redirected'],
  [-8, '', 'too long'],
  [-1, 'net::ERR_ABORTED', 'interrupted'],
  [-1, 'untrusted description', 'Check your network'],
] as const)('explains load failure %i %s', (code, description, message) => {
  expect(loadFailure(code, description)).toContain(message)
})

it.each([
  [403, 'denied'],
  [404, 'not found'],
  [429, 'Too many'],
  [500, 'server error'],
  [502, 'invalid response'],
  [503, 'unavailable'],
  [504, 'timed out'],
] as const)('handles HTTP %i only for document errors', (statusCode, hint) => {
  expect(httpFailure({ statusCode })).toContain(hint)
  expect(httpFailure({ statusCode, isForMainFrame: true })).toContain(
    String(statusCode),
  )
  expect(httpFailure({ statusCode, isForMainFrame: false })).toBeNull()
  expect(httpFailure({ statusCode, isTopFrame: false })).toBeNull()
})
