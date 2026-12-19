import { URL } from 'react-native-url-polyfill'
import { navigationTarget } from '../player/policy'
import type { Catalog, CatalogGame } from './types'

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Expected a catalog or game object.')
  return value as Record<string, unknown>
}
function field(value: unknown, key: string, max: number) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > max ||
    /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(
      value,
    )
  )
    throw new Error('Invalid ' + key + '.')
  return value.trim()
}
function identifier(value: unknown) {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(value))
    throw new Error('Invalid identifier.')
  return value
}
function link(value: unknown) {
  const input = field(value, 'URL', 2048)
  const url = navigationTarget(input)
  if (
    !url ||
    url.length > 2048 ||
    !/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(input)
  )
    throw new Error('Invalid game URL.')
  return url
}
// Require DNS names. The Android transport separately checks every DNS result.
export function sourceUrl(value: unknown) {
  const url = new URL(link(value))
  const labels = url.hostname.split('.')
  if (
    url.protocol !== 'https:' ||
    url.href.includes('#') ||
    url.hostname.length > 253 ||
    labels.length < 2 ||
    !labels.every((label) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label),
    ) ||
    !/^[a-z]{2,63}$/.test(labels[labels.length - 1]) ||
    /\.(localhost|local|internal|lan|home|arpa|onion|corp)$/.test(url.hostname)
  )
    throw new Error('Use an HTTPS URL with a public DNS name and no fragment.')
  return url.href
}
function game(value: unknown): CatalogGame {
  const g = record(value)
  const result: CatalogGame = {
    id: identifier(g.id),
    title: field(g.title, 'title', 100),
    url: link(g.url),
    category: field(g.category, 'category', 100),
    description: field(g.description, 'description', 1000),
  }
  if (g.tags !== undefined) {
    if (!Array.isArray(g.tags) || g.tags.length > 16)
      throw new Error('Invalid tags.')
    result.tags = g.tags.map((tag) => field(tag, 'tag', 40))
  }
  if (g.daily !== undefined) {
    if (typeof g.daily !== 'boolean') throw new Error('Invalid daily flag.')
    result.daily = g.daily
  }
  if (g.coverUrl !== undefined) result.coverUrl = sourceUrl(g.coverUrl)
  return result
}
export function parseCatalog(body: string): Catalog {
  let bytes = 0
  for (const char of body) {
    const n = char.codePointAt(0)!
    bytes += n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4
    if (bytes > 524288) throw new Error('Catalog exceeds 512 KiB.')
  }
  let value: unknown
  try {
    value = JSON.parse(body)
  } catch {
    throw new Error('Malformed catalog JSON.')
  }
  const c = record(value)
  if (c.schemaVersion !== 1)
    throw new Error('Unsupported catalog schema version.')
  const updatedAt = field(c.updatedAt, 'timestamp', 24)
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(updatedAt) ||
    !Number.isFinite(Date.parse(updatedAt)) ||
    new Date(updatedAt).toISOString() !==
      updatedAt.replace(/(\d\d:\d\d:\d\d)Z$/, '$1.000Z')
  )
    throw new Error('Invalid timestamp.')
  if (!Array.isArray(c.games) || !c.games.length || c.games.length > 500)
    throw new Error('Expected 1 to 500 games.')
  const games = c.games.map(game)
  for (const key of ['id', 'url'] as const) {
    if (new Set(games.map((g) => g[key])).size !== games.length)
      throw new Error('Duplicate game ' + key + '.')
  }
  return {
    schemaVersion: 1,
    id: identifier(c.id),
    name: field(c.name, 'name', 100),
    description: field(c.description, 'description', 1000),
    author: field(c.author, 'author', 100),
    ...(c.homepage === undefined ? {} : { homepage: sourceUrl(c.homepage) }),
    version: field(c.version, 'version', 64),
    updatedAt,
    games,
  }
}
