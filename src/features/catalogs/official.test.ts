import { it, expect } from '@jest/globals'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { adapter } from '../../database/testAdapter'
import { initialize } from '../../database/database'
import { repository } from '../../database/repository'
import { catalogRepository } from './repository'
import { catalogService } from './service'
import { communityGames } from './discovery'
import { officialUrl } from './official'
import { parseCatalog } from './validation'
import { catalog as builtins } from '../catalog/catalog'

const body = readFileSync(
  process.env.BROWSHELF_CATALOG_FILE || 'fixtures/catalogs/official.json',
  'utf8',
)
const manifest = parseCatalog(body)
it('validates official v1 with production parsing and normalized URL checks', () => {
  expect(manifest.id).toBe('browshelf.official')
  expect(manifest.games.length).toBeGreaterThanOrEqual(50)
  const urls = new Set(manifest.games.map((g) => g.url))
  for (const game of builtins.filter((g) => !g.url.includes('nytimes.com')))
    expect(urls.has(game.url)).toBe(true)
  expect(
    manifest.games.every(
      (g) => !g.coverUrl && g.daily === g.tags?.includes('daily'),
    ),
  ).toBe(true)
  const duplicate = {
    ...manifest.games[0],
    id: 'another',
    url: 'https://PLAY2048.CO:443',
  }
  expect(() =>
    parseCatalog(
      JSON.stringify({ ...manifest, games: [...manifest.games, duplicate] }),
    ),
  ).toThrow('Duplicate game url')
})
it('pins the published endpoint', () => {
  expect(officialUrl).toBe(
    'https://raw.githubusercontent.com/nishantver1/browshelf-catalog/main/catalog.json',
  )
})
it('installs only after confirmation, filters every category and preserves Library and reminders', async () => {
  const sqlite = new DatabaseSync(':memory:')
  try {
    const db = adapter(sqlite)
    await initialize(db)
    sqlite.exec(
      "INSERT INTO reminders(id,gameId,enabled,hour,minute,kind,days) VALUES('wordle','wordle',1,8,30,'daily','[]')",
    )
    const snapshot = async () => ({
      games: await repository(db).all(),
      reminders: await db.getAllAsync('SELECT * FROM reminders'),
      version: await db.getFirstAsync('PRAGMA user_version'),
    })
    const original = await snapshot()
    const repo = catalogRepository(db)
    const service = catalogService(repo, async () => ({ status: 200, body }))
    const draft = await service.preview(
      officialUrl,
      new AbortController().signal,
    )
    expect(await repo.all()).toHaveLength(0)
    expect(draft.recommended).toBe(true)
    const source = await draft.confirm()
    await expect(
      service.preview(officialUrl, new AbortController().signal),
    ).rejects.toThrow('Duplicate')
    expect(await snapshot()).toEqual(original)
    for (const category of [
      'Anime',
      'Sports',
      'Gaming',
      'Music',
      'Movies',
      'Geography',
      'History',
      'Trivia',
      'Food',
      'Word',
      'Logic',
      'Casual',
    ]) {
      const matches = communityGames([source], '', category)
      expect(matches.length).toBeGreaterThan(0)
      expect(matches.every((e) => e.game.category === category)).toBe(true)
    }
    await repo.setEnabled(source.url, false)
    expect(communityGames(await repo.all())).toHaveLength(0)
    await repo.remove(source.url)
    expect(await snapshot()).toEqual(original)
  } finally {
    sqlite.close()
  }
})
