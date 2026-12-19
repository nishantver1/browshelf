import type { Database } from '../../database/database'
import { repository } from '../../database/repository'
import type { Catalog, Source, Validators } from './types'
import { parseCatalog, sourceUrl } from './validation'

export async function addCatalogs(db: Database) {
  await db.execAsync(`CREATE TABLE catalog_sources(
 id TEXT PRIMARY KEY NOT NULL,
 url TEXT UNIQUE NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 refreshedAt INTEGER NOT NULL,
 etag TEXT, modified TEXT,
 revision TEXT NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 manifest TEXT NOT NULL
 );`)
}
type Row = Omit<Source, 'enabled' | 'catalog'> & {
  id: string
  enabled: number
  manifest: string
}
function decode({ manifest, id, enabled, ...rest }: Row): Source {
  // A subscription restored without a cache awaits explicit manual refresh.
  if (manifest === '' && rest.refreshedAt === 0) {
    return {
      ...rest,
      enabled: !!enabled,
      catalog: {
        schemaVersion: 1,
        id,
        name: id,
        description: '',
        author: '',
        version: '',
        updatedAt: '',
        games: [],
      },
    }
  }
  const catalog = parseCatalog(manifest)
  if (catalog.id !== id) throw new Error('Invalid cached catalog identity.')
  return { ...rest, enabled: !!enabled, catalog }
}
export const maxSources = 12
export const maxCacheBytes = 4 * 1024 * 1024
// Keep the quota predicate inside each write, including concurrent inserts.
const fits =
  '(SELECT coalesce(sum(length(CAST(manifest AS BLOB))),0) FROM catalog_sources WHERE url<>?) + length(CAST(? AS BLOB)) <= ?'
export function catalogRepository(
  db: Database,
  enqueue: <T>(task: () => Promise<T>) => Promise<T> = (task) => task(),
) {
  async function checkNew(url: string, id?: string) {
    const stats = await db.getFirstAsync<{ total: number; duplicate: number }>(
      'SELECT count(*) total, count(CASE WHEN url=? OR id=? THEN 1 END) duplicate FROM catalog_sources',
      sourceUrl(url),
      id ?? null,
    )
    if (stats?.duplicate) throw new Error('Duplicate catalog ID or source URL.')
    if (stats && stats.total >= maxSources)
      throw new Error(
        'Limit of ' + maxSources + ' sources reached. Remove a source first.',
      )
  }

  async function get(url: string) {
    const row = await db.getFirstAsync<Row>(
      'SELECT * FROM catalog_sources WHERE url=?',
      sourceUrl(url),
    )
    return row && decode(row)
  }
  // One statement commits games and validators together. A concurrent disable,
  // delete or replacement invalidates the revision held by a pending request.
  async function store(
    url: string,
    catalog: Catalog,
    headers: Validators,
    previous?: Source,
  ) {
    const target = sourceUrl(url)
    const checked = parseCatalog(JSON.stringify(catalog))
    const manifest = JSON.stringify(checked)
    const args = [
      manifest,
      Date.now(),
      headers.etag,
      headers.modified,
      checked.id,
      target,
    ] as const
    let row: Row | null
    if (previous) {
      row = await db.getFirstAsync<Row>(
        `UPDATE catalog_sources SET manifest=?,refreshedAt=?,etag=?,modified=?,revision=lower(hex(randomblob(16)))
 WHERE id=? AND url=? AND revision=? AND enabled=1 AND ${fits} RETURNING *`,
        ...args,
        previous.revision,
        target,
        manifest,
        maxCacheBytes,
      )
      if (!row) {
        if (
          previous.catalog.id !== checked.id ||
          (await get(target))?.revision !== previous.revision
        )
          throw new Error('Catalog identity or source changed during refresh.')
        throw new Error('Catalog cache exceeds 4 MiB. Remove a source first.')
      }
    } else {
      row = await db.getFirstAsync<Row>(
        `INSERT INTO catalog_sources(manifest,refreshedAt,etag,modified,id,url) SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM catalog_sources) < ? AND ${fits} ON CONFLICT DO NOTHING RETURNING *`,
        ...args,
        maxSources,
        target,
        manifest,
        maxCacheBytes,
      )
      if (!row) {
        await checkNew(target, checked.id)
        throw new Error('Catalog cache exceeds 4 MiB. Remove a source first.')
      }
    }
    return decode(row)
  }
  return {
    get,
    checkNew,
    store: (...args: Parameters<typeof store>) => enqueue(() => store(...args)),
    async all() {
      return (
        await enqueue(() =>
          db.getAllAsync<Row>('SELECT * FROM catalog_sources ORDER BY id'),
        )
      ).map(decode)
    },
    async setEnabled(url: string, enabled: boolean) {
      await enqueue(() =>
        db.runAsync(
          'UPDATE catalog_sources SET enabled=?,revision=lower(hex(randomblob(16))) WHERE url=?',
          Number(enabled),
          sourceUrl(url),
        ),
      )
    },
    async remove(url: string) {
      await enqueue(() =>
        db.runAsync('DELETE FROM catalog_sources WHERE url=?', sourceUrl(url)),
      )
    },
    async addToLibrary(url: string, id: string) {
      const source = await get(url)
      const game =
        source?.enabled && source.catalog.games.find((g) => g.id === id)
      if (!game) throw new Error('Catalog game unavailable.')
      return repository(db).add(game)
    },
  }
}
