import type { Database } from '../../database/database'
import { reminderStore } from '../../database/reminders'
import { notifications, permission } from '../reminders/notifications'
import { reconcile, type Snapshot } from '../reminders/scheduler'
import { check, InvalidBackup, parseBackup, type Section } from './format'
import { emptyPreview, plan, type Options } from './plan'
import { snapshot } from './snapshot'

export function backupFilename(date = new Date()) {
  return 'BrowShelf-' + date.toISOString().replace(/[:.]/g, '-') + '.browshelf'
}

async function syncNative(state: Snapshot) {
  if (!notifications) throw Error('Notification bridge unavailable.')
  const allowed = await permission(notifications, false, state.preferences)
  await reconcile(notifications, state, allowed === 'Allowed')
}
type Queue = <T>(task: () => Promise<T>) => Promise<T>
// Bind to LibraryProvider's write queue, or use an isolated connection in tests.
export function backupEngine(db: Database, enqueue: Queue, sync = syncNative) {
  function transaction<T>(task: () => Promise<T>) {
    return enqueue(async () => {
      let result!: T
      await db.withTransactionAsync(async () => {
        result = await task()
      })
      return result
    })
  }
  return {
    exportBackup(keys?: readonly Section[]) {
      const selection = keys?.slice()
      return transaction(() => snapshot(db, selection))
    },
    async preview(raw: string, options: Options) {
      try {
        const b = parseBackup(raw)
        const request = {
          mode: options.mode,
          sections: options.sections?.slice(),
        }
        return await transaction(
          async () => (await plan(db, b, request)).preview,
        )
      } catch (error) {
        if (!(error instanceof InvalidBackup)) throw error
        return { ...emptyPreview(), invalid: [error.message] }
      }
    },
    restore(raw: string, options: Options & { confirmed?: boolean }) {
      const { mode, confirmed } = options
      const sections = options.sections?.slice()
      return enqueue(async () => {
        const b = parseBackup(raw)
        check(
          mode !== 'replace' || confirmed === true,
          'Replace requires confirmation.',
        )
        let result!: Awaited<ReturnType<typeof plan>>
        await db.withTransactionAsync(async () => {
          result = await plan(db, b, { mode, sections })
          check(!result.preview.invalid.length, result.preview.invalid[0])
          for (const [sql, ...params] of result.writes)
            await db.runAsync(sql, ...params)
        })
        // A bridge failure cannot roll back a committed database. Startup and
        // foreground reconciliation retry the same deterministic schedule diff.
        let schedules: 'unchanged' | 'reconciled' | 'pending' = 'unchanged'
        if (result.sync) {
          try {
            await sync(await reminderStore(db).read())
            schedules = 'reconciled'
          } catch {
            schedules = 'pending'
          }
        }
        return { ...result.preview, schedules }
      })
    },
  }
}
