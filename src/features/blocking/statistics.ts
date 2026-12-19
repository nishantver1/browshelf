import { AppState } from 'react-native'
import { useEffect } from 'react'
import {
  localDay,
  type Batch,
  type statisticsStore,
} from '../../database/statistics'
import { filters } from './lists'

export type CounterModule = {
  counterBatch(epoch: string): Promise<Batch | null>
  acknowledgeBatch(id: string): Promise<void>
  sessionCount(id: string): Promise<number>
  finishSession(id: string): void
}

function supportsCounters(value: unknown): value is CounterModule {
  const api = value as Partial<CounterModule> | null
  return (
    typeof api?.counterBatch === 'function' &&
    typeof api.acknowledgeBatch === 'function' &&
    typeof api.sessionCount === 'function' &&
    typeof api.finishSession === 'function'
  )
}
export const counterModule: CounterModule | null = supportsCounters(filters)
  ? filters
  : null
type Queue = <T>(task: () => Promise<T>) => Promise<T>

export function statisticsService(
  store: ReturnType<typeof statisticsStore>,
  enqueue: Queue,
  api = counterModule,
) {
  let lastDay: number | undefined
  async function flush() {
    const day = localDay()
    if (lastDay !== day) {
      await store.prune(day)
      lastDay = day
    }
    if (!api) return
    // A statistics restore may have invalidated the last native batch.
    const epoch = (await store.state()).epoch
    const batch = await api.counterBatch(String(epoch))
    if (!batch) return
    await store.apply(batch, epoch, day)
    await api.acknowledgeBatch(batch.id)
  }
  return {
    flush: () => enqueue(flush),
    read: () =>
      enqueue(async () => {
        await flush()
        return store.read()
      }),
    reset: () =>
      enqueue(async () => {
        await flush()
        await store.reset()
        await flush()
      }),
  }
}
export type StatisticsService = ReturnType<typeof statisticsService>

export function useStatisticsFlush(service: StatisticsService) {
  useEffect(() => {
    const save = () =>
      void service.flush().catch(() => {
        /* remains pending for retry */
      })
    save()
    const subscription = AppState.addEventListener('change', save)
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') save()
    }, 15000)
    return () => {
      clearInterval(timer)
      subscription.remove()
      save()
    }
  }, [service])
}
