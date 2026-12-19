import { describe, expect, it } from '@jest/globals'

import { visibleGames, type Game } from './library'

const games: Game[] = [
  {
    id: '1',
    title: 'Wordle',
    category: 'Word games',
    url: 'https://example.com/words',
    favourite: true,
  },
  {
    id: '2',
    title: 'Krillion',
    category: 'Trivia',
    url: 'https://example.com/trivia',
  },
  {
    id: '3',
    title: 'Daily Crossword',
    category: 'Word games',
    url: 'https://example.com/crossword',
  },
]

describe('visibleGames', () => {
  it('finds titles and categories with case-insensitive, trimmed search', () => {
    expect(
      visibleGames(games, '  WORD  ', null, false, 'added').map(
        (game) => game.id,
      ),
    ).toEqual(['1', '3'])
    expect(visibleGames(games, 'TRIVIA', null, false, 'added')).toEqual([
      games[1],
    ])
  })

  it('combines search, category and favourites', () => {
    expect(visibleGames(games, 'word', 'Word games', true, 'added')).toEqual([
      games[0],
    ])
    expect(visibleGames(games, 'word', 'Trivia', true, 'added')).toEqual([])
  })

  it('sorts by title without modifying insertion order', () => {
    expect(
      visibleGames(games, '', null, false, 'title').map((game) => game.id),
    ).toEqual(['3', '2', '1'])
    expect(visibleGames(games, '', null, false, 'added')).toEqual(games)
    expect(games.map((game) => game.id)).toEqual(['1', '2', '3'])
  })
})
