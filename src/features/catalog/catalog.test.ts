import { expect, it, jest } from '@jest/globals'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { websiteUrl } from '../../shared/websiteUrl'
import { catalog, catalogByUrl, categories, starterGames } from './catalog'
import {
  collections,
  findGames,
  hasDailyPuzzle,
  playCatalogGame,
} from './discovery'

it('keeps stable IDs and distinct normalized HTTPS launch URLs', () => {
  expect(catalog.map((item) => item.id)).toEqual([
    'wordle',
    'krillion',
    'contexto',
    'connections',
    'strands',
    'quordle',
    'worldle',
    'globle',
    'travle',
    'timeguessr',
    'framed',
    'sudoku',
    '2048',
    'infinite-craft',
  ])
  expect(new Set(catalog.map((game) => game.id)).size).toBe(14)
  expect(catalogByUrl.size).toBe(14)
  for (const entry of catalog) {
    expect(entry.url).toMatch(/^https:\/\//)
    expect(websiteUrl(entry.url)).toBe(entry.url)
    expect(entry.description.trim().length).toBeGreaterThan(20)
    expect(categories).toContain(entry.category)
  }
  expect(starterGames.map((item) => item.id)).toEqual(['wordle', 'krillion'])
  expect(starterGames[0].favourite).toBe(true)
})
it('shows each game once in collections and once in the alphabetical view', () => {
  const all = collections.flatMap((group) => group.entries)
  expect(all).toHaveLength(14)
  expect(new Set(all)).toEqual(new Set(catalog))
  expect(collections[0].entries.every((entry) => entry.featured)).toBe(true)
  const titles = findGames('', 'All games').map((game) => game.title)
  expect(titles).toHaveLength(14)
  expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)))
})
it('combines case-insensitive title, tag and description searches with category selection', () => {
  expect(findGames('  COnTeXTo ', 'All games').map((item) => item.id)).toEqual([
    'contexto',
  ])
  expect(
    findGames('historical photos', 'Geography').map((item) => item.id),
  ).toEqual(['timeguessr'])
  expect(findGames('semantic', 'Word games').map((item) => item.id)).toEqual([
    'contexto',
  ])
  expect(findGames('semantic', 'Trivia')).toEqual([])
  expect(findGames('', 'Geography')).toHaveLength(4)
  expect(findGames('no-such-puzzle', 'All games')).toEqual([])
})
it('includes daily and mixed games in the daily view and excludes unlimited games', () => {
  expect(
    catalog
      .filter((item) => item.gameplay === 'unlimited')
      .map((item) => item.id),
  ).toEqual(['2048', 'infinite-craft'])
  expect(findGames('', 'Daily puzzles')).toHaveLength(12)
  expect(findGames('', 'Daily puzzles').every(hasDailyPuzzle)).toBe(true)
  expect(findGames('wordle', 'Daily puzzles')[0].gameplay).toBe('daily')
  expect(findGames('krillion', 'Daily puzzles')[0].gameplay).toBe('mixed')
})
it('launches unsaved entries without a database identity and resolves renamed saves by URL', () => {
  const entry = catalog[2]
  const play = jest.fn()
  const saved = new Map()
  playCatalogGame(entry, saved, play)
  expect(play).toHaveBeenCalledWith(entry)
  expect(entry).not.toHaveProperty('createdAt')
  expect(saved.size).toBe(0)
  const stored = { ...entry, id: 'my-id', title: 'My name', createdAt: 123 }
  saved.set(entry.url, stored)
  playCatalogGame(entry, saved, play)
  expect(play).toHaveBeenLastCalledWith(stored)
})

function coverDimensions(file: Buffer) {
  // Lossless VP8L packs width and height minus one in two 14-bit fields.
  if (
    file.length >= 25 &&
    file.toString('ascii', 0, 4) === 'RIFF' &&
    file.readUInt32LE(4) + 8 === file.length &&
    file.toString('ascii', 8, 16) === 'WEBPVP8L' &&
    file[20] === 0x2f
  ) {
    const bits = file.readUInt32LE(21)
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]
  }
  const start = file.indexOf(Buffer.from([0xff, 0xc0]))
  if (
    file[0] === 255 &&
    file[1] === 216 &&
    start >= 0 &&
    file.subarray(-2).toString('hex') === 'ffd9'
  )
    return [file.readUInt16BE(start + 7), file.readUInt16BE(start + 5)]
  throw new Error('Invalid cover')
}
it('checks real local cover files independently of Expo’s Jest image stub', () => {
  const old: Record<string, string> = {
    wordle: 'word-puzzle.jpg',
    krillion: 'ocean-trivia.jpg',
  }
  const load = (file: string) =>
    readFileSync(join(__dirname, '../../../assets/covers', file))
  expect(() => load('missing-cover.webp')).toThrow()
  expect(() => coverDimensions(Buffer.from('bad image'))).toThrow(
    'Invalid cover',
  )
  for (const item of catalog) {
    expect(item.cover).toEqual({
      testUri: '../../../assets/covers/' + (old[item.id] ?? item.id + '.webp'),
    })
    expect(item.coverLabel).toBeTruthy()
    expect(coverDimensions(load(old[item.id] ?? item.id + '.webp'))).toEqual([
      600, 660,
    ])
  }
})
