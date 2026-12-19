import { useMemo, useRef, useState, useEffect } from 'react'
import { Alert, Keyboard, type ScrollView } from 'react-native'
import { catalogService } from '../catalogs/service'
import type { catalogRepository } from '../catalogs/repository'
import type { Source } from '../catalogs/types'
type Preview = Awaited<ReturnType<ReturnType<typeof catalogService>['preview']>>
function failure(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : 'Could not complete the change. Check storage and try again.'
  return message.includes('connection failed') || message.includes('timed out')
    ? 'Offline or unreachable. ' + message
    : message
}

export function useSources(
  initial: Source[],
  repo: ReturnType<typeof catalogRepository>,
) {
  const service = useMemo(() => catalogService(repo), [repo])
  const [sources, setSources] = useState(initial)
  const [url, setUrl] = useState('')
  const [preview, setPreview] = useState<Preview>()
  const [busy, setBusy] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const current = useRef<AbortController | null>(null)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
      current.current?.abort()
    }
  }, [])
  async function run(
    label: string,
    task: (signal: AbortSignal) => Promise<void>,
    download = false,
  ) {
    if (!live.current || current.current) return
    Keyboard.dismiss()
    const controller = new AbortController()
    current.current = controller
    setDownloading(download)
    setBusy(label)
    setError('')
    setNotice('')
    try {
      await task(controller.signal)
    } catch (e) {
      if (live.current && !controller.signal.aborted) setError(failure(e))
    } finally {
      if (live.current) {
        if (controller.signal.aborted)
          setNotice('Cancelled. Completed changes are kept.')
        setBusy('')
      }
      current.current = null
    }
  }
  function replace(source: Source) {
    if (!live.current) return
    setSources((list) =>
      list.some((s) => s.url === source.url)
        ? list.map((s) => (s.url === source.url ? source : s))
        : [source, ...list],
    )
    setErrors((old) => ({ ...old, [source.url]: '' }))
  }
  function refresh(list: Source[]) {
    scroll.current?.scrollTo({ y: 0 })
    void run(
      'Refreshing…',
      async (signal) => {
        let failed = 0
        for (const [index, source] of list.entries()) {
          if (signal.aborted) return
          setBusy(
            'Refreshing ' +
              (index + 1) +
              ' of ' +
              list.length +
              ' · ' +
              source.catalog.name,
          )
          try {
            const result = await service.refresh(source.url, signal)
            if (!live.current) return
            if (result.status === 'cached') throw new Error(result.error)
            replace(result.source)
          } catch (e) {
            if (signal.aborted) return
            failed++
            setErrors((old) => ({ ...old, [source.url]: failure(e) }))
          }
        }
        if (failed)
          setError(
            'Could not refresh ' +
              failed +
              ' of ' +
              list.length +
              ' sources. See details below.',
          )
        else setNotice('Refresh complete.')
      },
      true,
    )
  }
  function remove(source: Source) {
    Alert.alert(
      'Remove source?',
      source.catalog.name +
        '\n' +
        source.url +
        '\n\nCached entries will be removed. Your Library games will stay.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            void run('Removing…', async () => {
              await repo.remove(source.url)
              if (live.current) {
                setSources((list) => list.filter((s) => s.url !== source.url))
                setNotice('Source removed.')
              }
            }),
        },
      ],
    )
  }

  function inspect(input: string) {
    void run(
      'Downloading preview…',
      async (signal) => {
        const draft = await service.preview(input, signal)
        if (!signal.aborted) setPreview(draft)
      },
      true,
    )
  }
  function confirm() {
    if (!preview) return
    void run('Saving source…', async () => {
      const source = await preview.confirm()
      if (!live.current) return
      replace(source)
      setPreview(undefined)
      setUrl('')
      setNotice('Source added. Browse its games in Catalogs.')
    })
  }
  function toggle(source: Source) {
    void run('Saving…', async () => {
      await repo.setEnabled(source.url, !source.enabled)
      const updated = await repo.get(source.url)
      if (updated) replace(updated)
    })
  }
  function discard() {
    setPreview(undefined)
    setError('')
  }
  return {
    sources,
    url,
    setUrl,
    preview,
    busy,
    downloading,
    error,
    notice,
    errors,
    scroll,
    cancel: () => current.current?.abort(),
    refresh,
    remove,
    inspect,
    confirm,
    discard,
    toggle,
  }
}
