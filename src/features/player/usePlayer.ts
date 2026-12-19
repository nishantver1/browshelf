import { useBlocking } from '../blocking/useBlocking'
import { useFocusEffect } from 'expo-router'
import {
  useCallback,
  useEffect,
  useMemo,
  type RefObject,
  useState,
} from 'react'
import {
  Alert,
  BackHandler,
  Clipboard,
  Linking,
  ToastAndroid,
} from 'react-native'
import type { WebView, WebViewProps } from 'react-native-webview'
import { URL } from 'react-native-url-polyfill'
import type { PlayerPreferences } from '../../database/repository'
import {
  backAction,
  loadFailure,
  httpFailure,
  navigationTarget,
  openExternal,
  webViewConfig,
} from './policy'

export function usePlayer(
  ref: RefObject<WebView<unknown> | null>,
  original: string,
  preferences: PlayerPreferences | undefined,
  close: () => void,
) {
  const [generation, setGeneration] = useState(0)
  const [fullscreen, setFullscreen] = useState(preferences?.fullscreen ?? false)
  // Preferences apply on the next launch. Changing userAgent mid-game can reload it.
  const [config] = useState(() => webViewConfig(preferences?.agent ?? 'mobile'))
  const [entry, setEntry] = useState(original)
  const source = useMemo(() => ({ uri: entry }), [entry])
  const [history, setHistory] = useState({
    url: original,
    back: false,
    forward: false,
  })
  const hostname = new URL(history.url).hostname
  const blocking = useBlocking(ref, original, hostname)
  const [failure, setFailure] = useState<{ message: string; status?: number }>({
    message: '',
  })
  const [gone, setGone] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [menu, setMenu] = useState(false)
  function fail(message: string, status?: number) {
    setLoading(false)
    setFailure({ message, status })
  }
  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => {
      ref.current?.stopLoading()
      fail('Loading timed out. Check your connection and try again.')
    }, 45000)
    return () => clearTimeout(timer)
  }, [loading, history.url, ref])
  const back = useCallback(() => {
    switch (backAction(fullscreen, history.back && !gone)) {
      case 'controls':
        setFullscreen(false)
        break
      case 'history':
        setFailure({ message: '' })
        ref.current?.goBack()
        break
      case 'exit':
        close()
    }
    return true
  }, [fullscreen, history.back, gone, close, ref])
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        back,
      )
      return () => subscription.remove()
    }, [back]),
  )

  function restart(target: string) {
    blocking.clearPage()
    setHistory({ url: target, back: false, forward: false })
    setEntry(target)
    setGone(false)
    setLoading(true)
    setFailure({ message: '' })
    setNotice('')
  }
  function refresh() {
    if (gone) {
      restart(history.url)
      return
    }
    setLoading(true)
    setFailure({ message: '' })
    setNotice('')
    ref.current?.reload()
  }
  function home() {
    if (history.url === original && !gone) {
      refresh()
      return
    }
    // The native view has no imperative loadUrl API. Reset history only on explicit return home.
    restart(original)
    setGeneration((value) => value + 1)
  }
  function browser() {
    void openExternal(history.url, (url) => Linking.openURL(url)).then((ok) => {
      if (!ok)
        Alert.alert(
          'Unable to open link',
          'Check that a browser is installed or copy the link instead.',
        )
    })
  }
  function copy() {
    const target = navigationTarget(history.url)
    if (!target) return
    try {
      Clipboard.setString(target)
      ToastAndroid.show('Website URL copied', ToastAndroid.SHORT)
    } catch {
      Alert.alert('Unable to copy link')
    }
  }
  const events: WebViewProps = {
    onShouldStartLoadWithRequest: ({ url }) => {
      if (navigationTarget(url)) return true
      if (loading)
        fail('The website tried to redirect to an unsupported address.')
      else
        setNotice(
          'Unsupported link blocked. Only HTTP and HTTPS pages can open.',
        )
      return false
    },
    ...blocking.events,
    onNavigationStateChange: ({ url, canGoBack, canGoForward }) => {
      const current = navigationTarget(url)
      if (!current) {
        ref.current?.stopLoading()
        fail('This redirect is not a valid HTTP or HTTPS address.')
        return
      }
      setHistory((prev) =>
        prev.url === current &&
        prev.back === canGoBack &&
        prev.forward === canGoForward
          ? prev
          : { url: current, back: canGoBack, forward: canGoForward },
      )
    },
    onLoadStart: ({ nativeEvent }) => {
      if (nativeEvent.loading) {
        setFailure({ message: '' })
        setNotice('')
        blocking.clearPage()
      }
      // Android also emits load-start for completed in-page history changes.
      setLoading(nativeEvent.loading)
    },
    onLoadEnd: () => setLoading(false),
    onError: (event) => {
      event.preventDefault()
      // A DNS failure can precede the first history event for a redirect.
      const target = navigationTarget(event.nativeEvent.url)
      if (target) setHistory((prev) => ({ ...prev, url: target }))
      fail(loadFailure(event.nativeEvent.code, event.nativeEvent.description))
    },
    onHttpError: ({ nativeEvent }) => {
      const message = httpFailure(nativeEvent)
      if (!message) return
      // A redirect can fail before navigation state catches up.
      const url = navigationTarget(nativeEvent.url)
      if (url) setHistory((prev) => ({ ...prev, url }))
      fail(message, nativeEvent.statusCode)
    },
    onRenderProcessGone: () => {
      blocking.clearPage()
      setGone(true)
      fail(
        'Android stopped the game page. Retry to reopen it. Unsaved progress may be lost.',
      )
    },
  }
  return {
    source,
    generation,
    config,
    events,
    fullscreen,
    setFullscreen,
    menu,
    setMenu,
    failed: failure.message,
    httpStatus: failure.status,
    launchUrl: original,
    gone,
    loading,
    notice,
    dismiss: () => setNotice(''),
    back,
    forward: () => {
      setFailure({ message: '' })
      ref.current?.goForward()
    },
    canBack: history.back && !gone,
    canForward: history.forward && !gone,
    refresh,
    home,
    browser,
    copy,
    close,
    hostname,
    blocking,
  }
}
export type Player = ReturnType<typeof usePlayer>
