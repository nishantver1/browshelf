import type { DatabaseSync } from 'node:sqlite'
import type { Database } from './database'
// Exercise the production SQL against a temporary file, without Expo's bridge.
export function adapter(sqlite: DatabaseSync): Database {
  return {
    async execAsync(sql) {
      sqlite.exec(sql)
    },
    async runAsync(sql, ...params) {
      return { changes: Number(sqlite.prepare(sql).run(...params).changes) }
    },
    async getFirstAsync<T>(sql: string, ...params: (string | number | null)[]) {
      return (sqlite.prepare(sql).get(...params) as T | undefined) ?? null
    },
    async getAllAsync<T>(sql: string, ...params: (string | number | null)[]) {
      return sqlite.prepare(sql).all(...params) as T[]
    },
    async withTransactionAsync(task) {
      sqlite.exec('BEGIN')
      try {
        await task()
        sqlite.exec('COMMIT')
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  }
}
