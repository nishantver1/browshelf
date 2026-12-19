import { websiteUrl } from '../../shared/websiteUrl'
import { sources } from '../../database/statistics'
import { normalizeDomain } from '../blocking/domains'
import { sourceUrl } from '../catalogs/validation'
import { officialId, officialUrl } from '../catalogs/official'
import { maxSources } from '../catalogs/repository'
import { clocks, styles } from '../reminders/preferences'
import { eligible, validate } from '../reminders/model'

export const sections = [
  'games',
  'reminders',
  'notifications',
  'theme',
  'layout',
  'blocking',
  'catalogs',
  'statistics',
] as const
export type Section = (typeof sections)[number]
export const maxBytes = 4 * 1024 * 1024
export const maxGames = 2000
export class InvalidBackup extends Error {}
export function check(
  ok: unknown,
  message = 'Invalid backup field.',
): asserts ok {
  if (!ok) throw new InvalidBackup(message)
}

type Reader<T> = (value: unknown) => T
function object(value: unknown) {
  check(
    value && typeof value === 'object' && !Array.isArray(value),
    'Expected a backup object.',
  )
  return value as Record<string, unknown>
}
function fields<S extends Record<string, Reader<unknown>>>(schema: S) {
  return (value: unknown) => {
    const obj = object(value)
    check(
      Object.keys(obj).every((k) =>
        Object.prototype.hasOwnProperty.call(schema, k),
      ),
      'Unsupported backup field.',
    )
    const result: Record<string, unknown> = {}
    for (const [key, read] of Object.entries(schema)) {
      try {
        result[key] = read(obj[key])
      } catch (e) {
        throw new InvalidBackup(
          key +
            ': ' +
            (e instanceof InvalidBackup ? e.message : 'Invalid value.'),
        )
      }
    }
    return result as { [K in keyof S]: ReturnType<S[K]> }
  }
}
function optional<T>(fn: Reader<T>) {
  return (v: unknown) => (v === undefined ? undefined : fn(v))
}
function list<T>(limit: number, fn: Reader<T>) {
  return (v: unknown) => {
    check(
      Array.isArray(v) && v.length <= limit,
      'Invalid list or record limit exceeded.',
    )
    return v.map((item, i) => {
      try {
        return fn(item)
      } catch (e) {
        throw new InvalidBackup(
          'Record ' +
            (i + 1) +
            ': ' +
            (e instanceof InvalidBackup ? e.message : 'Invalid value.'),
        )
      }
    })
  }
}
function unique(values: unknown[]) {
  check(new Set(values).size === values.length, 'Duplicate records.')
}
function text(max: number) {
  return (v: unknown) => {
    check(
      typeof v === 'string' &&
        v.length <= max &&
        v.trim() &&
        !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(
          v,
        ),
      'Invalid text or length.',
    )
    return v.trim()
  }
}
function flag(v: unknown) {
  check(typeof v === 'boolean')
  return v
}
function choice<const T extends readonly string[]>(options: T) {
  return (v: unknown) => {
    check(typeof v === 'string' && options.includes(v))
    return v as T[number]
  }
}
function integer(min: number, max: number) {
  return (v: unknown) => {
    check(
      typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max,
      'Invalid integer.',
    )
    return v
  }
}
function id(v: unknown) {
  const s = text(64)(v)
  check(/^[a-z0-9][a-z0-9._-]*$/.test(s), 'Invalid identifier.')
  return s
}
function gameId(v: unknown) {
  const s = id(v)
  check(s !== 'digest')
  return s
}
function address(v: unknown) {
  const url = websiteUrl(text(2048)(v))
  check(
    url && url.length <= 2048 && !/[?#]/.test(url),
    'Invalid URL or private query/fragment. Use a clean saved address.',
  )
  // Reject common session-bearing path forms as well as URL userinfo.
  let path: string
  try {
    path = decodeURIComponent(url)
  } catch {
    throw new InvalidBackup('Invalid URL encoding.')
  }
  check(
    !/[?#]|(?:[;/&]|^)(?:access_token|token|auth|api[_-]?key|session(?:id)?|jsessionid|password|secret|signature)(?:=|\/)/i.test(
      path,
    ),
    'Potential credential in URL.',
  )
  return url
}
function domain(v: unknown) {
  const host = normalizeDomain(text(255)(v))
  check(host, 'Invalid domain.')
  return host
}
const link = { id: gameId, url: address }
const game = fields({
  ...link,
  title: text(100),
  category: text(100),
  favourite: flag,
  fullscreen: flag,
  agent: choice(['mobile', 'desktop']),
  blockingOverride: choice(['on', 'off', 'global']),
})
const reminder = fields({
  id,
  enabled: flag,
  hour: integer(0, 23),
  minute: integer(0, 59),
  kind: choice(['daily', 'weekly', 'custom']),
  days: list(7, integer(0, 6)),
  selection: list(maxGames, gameId),
})
const count = integer(1, 1_000_000_000_000)
const read = fields({
  formatVersion: integer(1, 1),
  appVersion: text(64),
  createdAt: text(24),
  games: optional(list(maxGames, game)),
  links: optional(list(maxGames, fields(link))),
  reminders: optional(list(maxGames + 1, reminder)),
  notifications: optional(
    fields({
      sound: flag,
      vibration: flag,
      style: choice(styles),
      clock: choice(clocks),
    }),
  ),
  theme: optional(choice(['light', 'dark', 'system'])),
  layout: optional(choice(['grid', 'list'])),
  blocking: optional(
    fields({
      enabled: flag,
      network: flag,
      cosmetic: flag,
      popups: flag,
      easyList: flag,
      easyPrivacy: flag,
      blocked: list(256, domain),
      domains: list(256, domain),
    }),
  ),
  catalogs: optional(
    list(
      maxSources,
      fields({ id, url: (v) => address(sourceUrl(v)), enabled: flag }),
    ),
  ),
  statistics: optional(
    fields({
      sources: list(4, fields({ source: choice(Object.keys(sources)), count })),
      days: list(30, fields({ day: integer(0, 3000000), count })),
      games: list(maxGames, fields({ game: gameId, count })),
    }),
  ),
})
export type Backup = ReturnType<typeof read>
export function selected(keys: readonly Section[]) {
  check(
    keys.length && keys.every((k) => sections.includes(k)),
    'Select supported backup sections.',
  )
  unique([...keys])
  return new Set(keys)
}
export function parseBackup(raw: string) {
  check(
    typeof raw === 'string' && raw.length <= maxBytes,
    'Backup exceeds 4 MiB.',
  )
  // Bound parser work before allocating nested objects. Ignore punctuation
  // inside JSON strings, including escaped quotes.
  let bytes = 0,
    depth = 0,
    separators = 0
  let quoted = false,
    escaped = false
  for (const c of raw) {
    const n = c.codePointAt(0)!
    bytes += n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4
    check(bytes <= maxBytes, 'Backup exceeds 4 MiB.')
    if (escaped) escaped = false
    else if (quoted && c === '\\') escaped = true
    else if (c === '"') quoted = !quoted
    else if (!quoted) {
      if (c === '[' || c === '{')
        check(++depth <= 4, 'Backup nesting limit exceeded.')
      if (c === ']' || c === '}') check(--depth >= 0, 'Malformed backup JSON.')
      if (c === ',')
        check(++separators <= 65000, 'Backup record limit exceeded.')
    }
  }
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new InvalidBackup('Malformed backup JSON.')
  }
  check(object(data).formatVersion === 1, 'Unsupported backup version.')
  const b = read(data)
  check(
    sections.some((k) => b[k] !== undefined),
    'Empty backup.',
  )
  check(
    /^\d+\.\d+\.\d+(?:[-+][a-z0-9.+-]+)?$/i.test(b.appVersion),
    'Invalid app version.',
  )
  check(
    Number.isFinite(Date.parse(b.createdAt)) &&
      new Date(b.createdAt).toISOString() === b.createdAt,
    'Invalid creation time.',
  )
  check(!(b.games && b.links), 'Unexpected game links.')
  const refs = b.games ?? b.links ?? []
  unique(refs.map((g) => g.url))
  const urls = new Map(refs.map((g) => [g.id, g.url]))
  check(urls.size === refs.length, 'Duplicate game ID.')
  const referenced = new Set<string>()
  function reference(key: string) {
    const url = urls.get(key)
    check(url, 'Missing game reference.')
    referenced.add(key)
    return url
  }
  unique(b.reminders?.map((r) => r.id) ?? [])
  for (const r of b.reminders ?? []) {
    if (r.id !== 'digest') {
      reference(r.id)
      check(!r.selection.length, 'Unexpected digest selection.')
    }
    unique(r.selection)
    for (const key of r.selection)
      check(
        eligible({ id: key, url: reference(key), title: '', category: '' }),
        'Invalid digest game.',
      )
    try {
      validate({ ...r, snooze: null })
    } catch {
      throw new InvalidBackup('Invalid reminder schedule.')
    }
  }
  if (b.blocking) {
    unique(b.blocking.blocked)
    unique(b.blocking.domains)
  }
  if (b.catalogs) {
    unique(b.catalogs.map((c) => c.id))
    unique(b.catalogs.map((c) => c.url))
    for (const c of b.catalogs)
      check(
        (c.id === officialId) === (c.url === officialUrl),
        'Unexpected official catalog identity.',
      )
  }
  if (b.statistics) {
    const { sources, days, games } = b.statistics
    unique(sources.map((s) => s.source))
    unique(days.map((d) => d.day))
    unique(games.map((g) => g.game))
    for (const g of games) reference(g.game)
    const total = (rows: { count: number }[]) =>
      rows.reduce((n, r) => n + r.count, 0)
    check(
      total(days) <= total(sources) && total(games) <= total(sources),
      'Inconsistent statistics.',
    )
  }
  if (b.links) check(referenced.size === b.links.length, 'Unused game links.')
  return b
}
