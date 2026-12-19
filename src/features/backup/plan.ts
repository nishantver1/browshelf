import type { Database } from '../../database/database'
import { localDay } from '../../database/statistics'
import { websiteUrl } from '../../shared/websiteUrl'
import { catalogByUrl } from '../catalog/catalog'
import { maxSources } from '../catalogs/repository'
import { check, selected, sections, type Backup, type Section } from './format'

export type Options = {
  mode: 'merge' | 'replace'
  sections?: readonly Section[]
}
export function emptyPreview() {
  return {
    gamesToAdd: [] as string[],
    duplicateGames: [] as string[],
    gamesToRemove: [] as string[],
    remapped: [] as { from: string; to: string }[],
    conflicts: [] as string[],
    remindersToRestore: [] as string[],
    settingsToUpdate: [] as string[],
    catalogsToRestore: [] as string[],
    invalid: [] as string[],
    statistics: false,
    remindersToRemove: 0,
    catalogsToRemove: 0,
  }
}
type Identity = { id: string; url: string }
type Statement = [string, ...(string | number | null)[]]
// Build exactly the same parameterized operations for preview and commit.
// No SQL from the backup itself is ever evaluated.
export async function plan(db: Database, b: Backup, options: Options) {
  const replace = options.mode === 'replace'
  check(replace || options.mode === 'merge', 'Invalid restore mode.')
  const use = selected(
    options.sections ?? sections.filter((k) => b[k] !== undefined),
  )
  for (const k of use) check(b[k] !== undefined, 'Section absent from backup.')
  const p = emptyPreview()
  const writes: Statement[] = []
  const add = (...statement: Statement) => writes.push(statement)
  const existing = await db.getAllAsync<Identity>(
    'SELECT id,url FROM games ORDER BY id',
  )
  const byUrl = new Map(existing.map((g) => [websiteUrl(g.url), g.id]))
  const taken = new Set(existing.map((g) => g.id))
  const mapping = new Map<string, string>()
  const incoming = use.has('games') ? b.games! : []
  const reserved = new Set(incoming.map((g) => g.id))
  const keep = new Set(incoming.map((g) => g.url))
  const removing =
    replace && use.has('games')
      ? existing.filter((g) => !keep.has(websiteUrl(g.url) ?? ''))
      : []
  const removed = new Set(removing.map((g) => g.id))
  const localReminders = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM reminders',
  )
  const reminderIds = new Set(localReminders.map((r) => r.id))
  if (replace && use.has('reminders')) {
    p.remindersToRemove = reminderIds.size
    add('DELETE FROM reminders')
  } else if (removed.size) {
    const digest = await db.getAllAsync<{ gameId: string }>(
      'SELECT gameId FROM digest_games',
    )
    if (
      removing.some((g) => reminderIds.has(g.id)) ||
      digest.some((d) => removed.has(d.gameId))
    )
      p.invalid.push('Replacing games would remove unselected reminders.')
  }
  if (removed.size && !use.has('statistics')) {
    const counts = await db.getAllAsync<{ game: string }>(
      'SELECT game FROM block_games',
    )
    if (counts.some((c) => removed.has(c.game)))
      p.invalid.push('Replacing games would remove unselected statistics.')
  }
  for (const g of removing) {
    p.gamesToRemove.push(g.id)
    add('DELETE FROM games WHERE id=?', g.id)
  }
  let next = 1
  for (const g of incoming) {
    const current = byUrl.get(g.url)
    let id = current ?? g.id
    if (current) p.duplicateGames.push(g.id)
    else {
      if (taken.has(id)) {
        do {
          id = 'restored-' + next++
        } while (taken.has(id) || reserved.has(id))
        p.conflicts.push('Game ID already used: ' + g.id)
      }
      taken.add(id)
      p.gamesToAdd.push(id)
    }
    mapping.set(g.id, id)
    if (g.id !== id) p.remapped.push({ from: g.id, to: id })
    if (current && !replace) continue
    const values = [
      g.title,
      g.category,
      Number(g.favourite),
      Number(g.fullscreen),
      g.agent,
      g.blockingOverride,
    ] as const
    if (current)
      add(
        'UPDATE games SET title=?,category=?,favourite=?,fullscreen=?,agent=?,blockingOverride=?,updatedAt=unixepoch() WHERE id=?',
        ...values,
        id,
      )
    else
      add(
        'INSERT INTO games(title,category,favourite,fullscreen,agent,blockingOverride,id,url,coverId) VALUES(?,?,?,?,?,?,?,?,?)',
        ...values,
        id,
        g.url,
        catalogByUrl.get(g.url)?.id ?? null,
      )
  }
  if (!use.has('games')) {
    for (const g of b.games ?? b.links ?? []) {
      const id = byUrl.get(g.url)
      if (id) mapping.set(g.id, id)
    }
  }
  function resolve(key: string) {
    const id = mapping.get(key)
    if (!id) p.invalid.push('Missing destination game: ' + key)
    return id ?? ''
  }
  if (use.has('reminders'))
    for (const r of b.reminders!) {
      const digest = r.id === 'digest'
      const id = digest ? 'digest' : resolve(r.id)
      if (!id) continue
      if (!replace && reminderIds.has(id)) {
        p.conflicts.push('Kept local reminder: ' + id)
        continue
      }
      p.remindersToRestore.push(id)
      add(
        'INSERT INTO reminders(id,gameId,enabled,hour,minute,kind,days) VALUES(?,?,?,?,?,?,?)',
        id,
        digest ? null : id,
        Number(r.enabled),
        r.hour,
        r.minute,
        r.kind,
        JSON.stringify(r.days),
      )
      for (const key of r.selection)
        add('INSERT INTO digest_games(gameId) VALUES(?)', resolve(key))
    }
  const settings = await db.getAllAsync<{ key: string }>(
    'SELECT key FROM settings',
  )
  for (const key of ['theme', 'layout', 'notifications', 'blocking'] as const) {
    if (!use.has(key)) continue
    if (!replace && settings.some((s) => s.key === key)) {
      p.conflicts.push('Kept local setting: ' + key)
      continue
    }
    const value = b[key]!
    p.settingsToUpdate.push(key)
    add(
      'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      key,
      typeof value === 'string' ? value : JSON.stringify(value),
    )
  }
  if (use.has('catalogs')) {
    const rows = await db.getAllAsync<Identity>(
      'SELECT id,url FROM catalog_sources',
    )
    const same = (a: Identity, c: Identity) => a.id === c.id && a.url === c.url
    if (replace)
      for (const row of rows) {
        if (!b.catalogs!.some((c) => same(row, c))) {
          add('DELETE FROM catalog_sources WHERE id=?', row.id)
          p.catalogsToRemove++
        }
      }
    let total = rows.length - p.catalogsToRemove
    for (const c of b.catalogs!) {
      const match = rows.find((row) => row.id === c.id || row.url === c.url)
      if (match && !replace) {
        p.conflicts.push('Kept local catalog: ' + c.id)
        continue
      }
      if (rows.some((row) => same(row, c)))
        add(
          'UPDATE catalog_sources SET enabled=?,revision=lower(hex(randomblob(16))) WHERE id=?',
          Number(c.enabled),
          c.id,
        )
      else {
        total++
        add(
          "INSERT INTO catalog_sources(id,url,enabled,refreshedAt,manifest) VALUES(?,?,?,0,'')",
          c.id,
          c.url,
          Number(c.enabled),
        )
      }
      p.catalogsToRestore.push(c.id)
    }
    if (total > maxSources) p.invalid.push('Catalog source limit exceeded.')
  }
  if (use.has('statistics')) {
    if (
      !replace &&
      (await db.getFirstAsync('SELECT 1 FROM block_sources LIMIT 1'))
    )
      p.conflicts.push('Kept local statistics.')
    else {
      p.statistics = true
      add('DELETE FROM block_games')
      add('DELETE FROM block_sources')
      add('DELETE FROM block_days')
      add(
        'UPDATE block_state SET epoch=epoch+1,lastBatch=NULL WHERE singleton=1',
      )
      const today = localDay()
      for (const row of b.statistics!.sources)
        add(
          'INSERT INTO block_sources(source,count) VALUES(?,?)',
          row.source,
          row.count,
        )
      for (const row of b.statistics!.days)
        if (row.day >= today - 29 && row.day <= today)
          add(
            'INSERT INTO block_days(day,count) VALUES(?,?)',
            row.day,
            row.count,
          )
      for (const row of b.statistics!.games)
        add(
          'INSERT INTO block_games(game,count) VALUES(?,?)',
          resolve(row.game),
          row.count,
        )
    }
  }
  return {
    preview: p,
    writes,
    sync: use.has('reminders') || use.has('games') || use.has('notifications'),
  }
}
