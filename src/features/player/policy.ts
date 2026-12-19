import type { WebViewProps } from 'react-native-webview'
import type { PlayerPreferences } from '../../database/repository'
import { websiteUrl } from '../../shared/websiteUrl'

const session = {
  domStorageEnabled: true,
  incognito: false,
  cacheEnabled: true,
  thirdPartyCookiesEnabled: false,
}
const desktopAgent =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36'

// Keep future content rules separate from these baseline restrictions.
export function webViewConfig(agent: PlayerPreferences['agent']) {
  return {
    ...session,
    userAgent: agent === 'desktop' ? desktopAgent : undefined,
    javaScriptEnabled: true,
    javaScriptCanOpenWindowsAutomatically: false,
    setSupportMultipleWindows: true,
    allowFileAccess: false,
    allowFileAccessFromFileURLs: false,
    allowUniversalAccessFromFileURLs: false,
    geolocationEnabled: false,
    allowsProtectedMedia: false,
    mediaPlaybackRequiresUserAction: true,
    webviewDebuggingEnabled: false,
    mixedContentMode: 'never',
    // A whitelist miss triggers Linking in react-native-webview. Route every
    // scheme through our own decision instead, including after redirects.
    originWhitelist: ['*'],
  } satisfies WebViewProps
}
export function navigationTarget(url: string) {
  return typeof url === 'string' ? websiteUrl(url) : null
}
export async function openExternal(
  url: string,
  open: (target: string) => Promise<unknown>,
) {
  const target = websiteUrl(url)
  if (!target) return false
  try {
    await open(target)
    return true
  } catch {
    return false
  }
}
export function loadFailure(code: number, description: string) {
  if (code === -11 || /SSL|CERT_/i.test(description))
    return 'The secure connection failed. Check the address and your device clock. Do not bypass certificate warnings.'
  if (/INTERNET_DISCONNECTED|OFFLINE/i.test(description))
    return 'You appear to be offline. Reconnect and try again.'
  if (code === -2 || /NAME_NOT_RESOLVED/.test(description))
    return 'The website address could not be found. Check the address and your connection.'
  if (code === -8 || /TIMED_OUT/.test(description))
    return 'The website took too long to respond.'
  if (code === -9 || /TOO_MANY_REDIRECTS/.test(description))
    return 'The website redirected too many times.'
  if (/ABORTED|CANCELLED/.test(description))
    return 'Page loading was interrupted.'
  return 'Could not connect to the website. Check your network and try again.'
}
export function backAction(fullscreen: boolean, canGoBack: boolean) {
  return fullscreen ? 'controls' : canGoBack ? 'history' : 'exit'
}

// Android WebView 14.0.1 only dispatches TopHttpErrorEvent for main frames.
// Keep explicit frame information authoritative if supplied by a bridge.
export function httpFailure(event: {
  statusCode: number
  isForMainFrame?: boolean
  isTopFrame?: boolean
}) {
  const code = event.statusCode
  if (
    event.isForMainFrame === false ||
    event.isTopFrame === false ||
    !Number.isInteger(code) ||
    code < 400 ||
    code > 599
  )
    return null
  const messages: Record<number, string> = {
    403: 'The site denied access. Check its access requirements or open it in your browser.',
    404: 'Page not found. Check the game address or return to the game start.',
    429: 'Too many requests. Wait before trying again.',
    500: 'The website encountered a server error. Try again later.',
    502: 'The gateway received an invalid response from the website. Try again later.',
    503: 'The service is unavailable. Try again later or open the site in your browser.',
    504: 'The gateway timed out waiting for the website. Try again later.',
  }
  return (
    'HTTP ' +
    code +
    ' · ' +
    (messages[code] ?? 'The website could not load this page.')
  )
}
