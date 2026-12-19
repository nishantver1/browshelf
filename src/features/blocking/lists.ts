import { useEffect, useState, useCallback, useRef } from 'react'
import { AppState, TurboModuleRegistry, type TurboModule } from 'react-native'
import type { BlockingSettings } from './preferences'
import { listMask } from './policy'

type ListStatus = {
  updated: number
  supported: number
  skipped: number
  invalid: number
  failed: boolean
}
type Report = Record<'EasyList' | 'EasyPrivacy', ListStatus>
type NativeFilters = TurboModule & {
  sync(mask: number, online: boolean, force: boolean): Promise<Report>
  selectors(mask: number, host: string): Promise<string[]>
}
function detect() {
  try {
    const api = TurboModuleRegistry.get<NativeFilters>('BrowShelfFilters')
    return typeof api?.sync === 'function' &&
      typeof api.selectors === 'function'
      ? api
      : null
  } catch {
    return null
  }
}
export const filters = detect()

// Share identical work across effect restarts and repeated button presses.
// Two sequential downloads have a native deadline of 35 seconds each.
export function listRequests(api: NativeFilters) {
  const running = new Map<string, Promise<Report>>()
  return (mask: number, online: boolean, force: boolean) => {
    const key = mask + '-' + online
    const existing = running.get(key)
    if (existing) return existing
    let timer: ReturnType<typeof setTimeout>
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Filter worker timeout')),
        90000,
      )
    })
    const task = Promise.race([
      Promise.resolve().then(() => api.sync(mask, online, force)),
      timeout,
    ]).finally(() => {
      clearTimeout(timer)
      running.delete(key)
    })
    running.set(key, task)
    return task
  }
}
const request = filters && listRequests(filters)

export function needsUpdate(report: Report, mask: number, now: number) {
  return [report.EasyList, report.EasyPrivacy].some(
    (status, i) =>
      !!(mask & (1 << i)) &&
      (status.failed ||
        !status.updated ||
        now < status.updated ||
        now - status.updated >= 4 * 86400000),
  )
}

export function useLists(settings: BlockingSettings) {
  const mask = listMask(settings)
  const [report, setReport] = useState<Report>()
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const runManual = useRef<() => void>(() => {})
  const refresh = useCallback(() => runManual.current(), [])
  useEffect(() => {
    if (!request || !mask) return
    const sync = request
    let disposed = false
    let busy = false
    let saved: Report | undefined
    function publish(next: Report) {
      saved = next
      if (!disposed)
        setReport((previous) =>
          JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
        )
    }
    async function run(force = false) {
      if (disposed || busy) return
      if (!force && saved && !needsUpdate(saved, mask, Date.now())) return
      busy = true
      setLoading(true)
      setFailed(false)
      try {
        const cached = saved ?? (await sync(mask, false, false))
        if (!saved) publish(cached)
        if (
          !disposed &&
          (force ||
            (AppState.currentState === 'active' &&
              needsUpdate(cached, mask, Date.now())))
        ) {
          publish(await sync(mask, true, force))
        }
      } catch {
        if (!disposed) setFailed(true)
      } finally {
        busy = false
        if (!disposed) setLoading(false)
      }
    }
    runManual.current = () => void run(true)
    void run()
    const subscription = AppState.addEventListener('change', (s) => {
      if (s === 'active') void run()
    })
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void run()
    }, 3600000)
    return () => {
      disposed = true
      subscription.remove()
      clearInterval(interval)
    }
  }, [mask])
  return {
    report,
    loading: !!mask && loading,
    failed: !!mask && failed,
    refresh,
  }
}
