import { type RefObject, useEffect, useRef, useState, useMemo } from 'react'
import { URL } from 'react-native-url-polyfill'
import type { WebView, WebViewProps } from 'react-native-webview'
import { useLibrary } from '../library/LibraryProvider'
import { navigationTarget } from '../player/policy'
import { cosmeticScript } from './cosmetic'
import { filters } from './lists'
import { effectivePolicy, listMask, networkId } from './policy'
import { popupRequest, reviewPopup } from './popup'
import { nativeBlocking } from './availability'
import type { Override } from './preferences'
import { counterModule } from './statistics'

let sequence = 0
export function useBlocking(
  ref: RefObject<WebView<unknown> | null>,
  original: string,
  hostname: string,
) {
  const { games, blocking, setOverride, lists, statistics } = useLibrary()
  const game = games.find((item) => item.url === original)
  const [session] = useState(() => Date.now().toString(36) + '-' + ++sequence)
  useEffect(
    () => () => {
      counterModule?.finishSession(session)
      void statistics.flush().catch(() => {})
    },
    [session, statistics],
  )
  const [temporary, setTemporary] = useState<Override>('global')
  const override = game?.blockingOverride ?? temporary
  const policy = effectivePolicy(blocking, override, hostname)
  const [pending, setPending] = useState<ReturnType<typeof popupRequest>>(null)
  const [page, setPage] = useState<{ host: string } | null>(null)
  const mask = listMask(blocking)
  const used = useRef(false)
  const pageGeneration = useRef(0)
  const nativeID = useMemo(
    () =>
      nativeBlocking
        ? networkId(
            blocking,
            override,
            !!filters,
            counterModule ? session : undefined,
            game?.id,
          )
        : undefined,
    [blocking, override, session, game?.id],
  )
  // Each completed document gets a fresh object, including same-URL reloads.
  // Wait for the final hostname instead of applying the launch site's policy.
  useEffect(() => {
    if (!page || page.host !== hostname) return
    // History restoration can bring back a document with a previous style.
    if (policy.cosmetic) used.current = true
    if (!used.current) return
    const generation = pageGeneration.current
    let current = true
    function apply(extra: string[]) {
      if (current && generation === pageGeneration.current)
        ref.current?.injectJavaScript(
          cosmeticScript(policy.cosmetic, extra, hostname),
        )
    }
    if (policy.cosmetic && mask && filters)
      void filters.selectors(mask, hostname).then(apply, () => apply([]))
    else apply([])
    return () => {
      current = false
    }
  }, [page, hostname, policy.cosmetic, ref, mask, lists.report])

  function clearPage() {
    pageGeneration.current++
    setPending(null)
    setPage(null)
  }
  const events: Pick<WebViewProps, 'onLoad' | 'onOpenWindow' | 'nativeID'> = {
    nativeID,
    onLoad: ({ nativeEvent }) => {
      pageGeneration.current++
      const url = navigationTarget(nativeEvent.url)
      setPage(url ? { host: new URL(url).hostname } : null)
    },
    onOpenWindow: ({ nativeEvent }) => {
      const request = popupRequest(nativeEvent.targetUrl, policy.popups)
      // Keep one destination stable until the user decides or navigates.
      if (request) setPending((previous) => previous ?? request)
    },
  }
  function review() {
    if (!pending) return
    setPending(null)
    reviewPopup(pending.target)
  }
  async function change(value: Override) {
    if (game) await setOverride(game.id, value)
    else setTemporary(value)
  }
  return {
    session,
    events,
    clearPage,
    policy,
    override,
    change,
    saved: !!game,
    pending,
    review,
    dismiss: () => setPending(null),
  }
}
export type BlockingControls = ReturnType<typeof useBlocking>
