import type { Database } from './database'

export type BulkAction =
  | { kind: 'favourite'; value: boolean }
  | { kind: 'category'; value: string }
  | { kind: 'reminder'; value: boolean }
  | { kind: 'delete' }

// Keep each statement below SQLite's bind limit, even on older clients.
export async function applyBulk(
  db: Database,
  selection: readonly string[],
  action: BulkAction,
) {
  const ids = [...new Set(selection)]
  if (!ids.length) throw Error('Select at least one game.')
  const category = action.kind === 'category' ? action.value.trim() : ''
  if (action.kind === 'category' && (!category || category.length > 100))
    throw Error('Invalid category')
  const updatedAt = Math.floor(Date.now() / 1000)
  let affected = 0
  await db.withTransactionAsync(async () => {
    for (let start = 0; start < ids.length; start += 400) {
      const chunk = ids.slice(start, start + 400)
      const list = '(' + chunk.map(() => '?').join(',') + ')'
      if (action.kind === 'reminder') {
        const result = await db.runAsync(
          `UPDATE reminders SET enabled=?, snooze=CASE WHEN ?=0 THEN NULL ELSE snooze END, updatedAt=unixepoch() WHERE gameId IN ${list}`,
          Number(action.value),
          Number(action.value),
          ...chunk,
        )
        affected += result.changes
      } else {
        const result =
          action.kind === 'delete'
            ? await db.runAsync(
                'DELETE FROM games WHERE id IN ' + list,
                ...chunk,
              )
            : await db.runAsync(
                action.kind === 'category'
                  ? 'UPDATE games SET category=?,updatedAt=? WHERE id IN ' +
                      list
                  : 'UPDATE games SET favourite=?,updatedAt=? WHERE id IN ' +
                      list,
                action.kind === 'category' ? category : Number(action.value),
                updatedAt,
                ...chunk,
              )
        if (result.changes !== chunk.length) throw Error('Selection changed')
        affected += result.changes
      }
    }
  })
  return { affected, skipped: ids.length - affected, updatedAt }
}
