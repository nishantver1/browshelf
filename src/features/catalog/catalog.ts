import type { ImageRequireSource } from 'react-native'
import type { Game } from '../library/library'

export const categories = [
  'Word games',
  'Trivia',
  'Geography',
  'Logic',
  'Casual',
  'Creative',
] as const
export type Category = (typeof categories)[number]
export type Gameplay = 'daily' | 'unlimited' | 'mixed'
export const modeLabel: Record<Gameplay, string> = {
  daily: 'Daily',
  unlimited: 'Unlimited',
  mixed: 'Daily + other modes',
}

// Keep the serializable metadata separate from the local artwork binding.
export type CatalogMetadata = Readonly<{
  id: string
  title: string
  url: string
  category: Category
  description: string
  gameplay: Gameplay
  tags?: readonly string[]
  featured?: boolean
}>
export type CatalogEntry = CatalogMetadata &
  Readonly<{
    cover: ImageRequireSource
    coverLabel: string
  }>

// Migration 1 must always seed exactly these original records.
export const starterGames: readonly (Game & {
  category: Category
  cover: ImageRequireSource
})[] = [
  {
    id: 'wordle',
    title: 'Wordle',
    category: 'Word games',
    url: 'https://www.nytimes.com/games/wordle/index.html',
    cover: require('../../../assets/covers/word-puzzle.jpg'),
    favourite: true,
  },
  {
    id: 'krillion',
    title: 'Krillion',
    category: 'Trivia',
    url: 'https://krillion.io/',
    cover: require('../../../assets/covers/ocean-trivia.jpg'),
  },
]

export const catalog: readonly CatalogEntry[] = [
  {
    ...starterGames[0],
    description:
      'Find the five-letter word in six guesses. Each tile tells you which letters belong and where.',
    gameplay: 'daily',
    tags: ['letters', 'NYT', 'spelling'],
    featured: true,
    coverLabel: 'Three letter tiles above a golden blank',
  },
  {
    ...starterGames[1],
    description:
      'Give answers to a trivia prompt and see how deep you can dive by finding rare ones.',
    gameplay: 'mixed',
    tags: ['quiz', 'rare answers', 'ocean'],
    featured: true,
    coverLabel: 'A turquoise fish blowing bubbles above a wave',
  },
  {
    id: 'contexto',
    title: 'Contexto',
    url: 'https://contexto.me/',
    category: 'Word games',
    description:
      'Guess a secret word by meaning. Each guess gets a rank showing how close it is to the answer.',
    gameplay: 'mixed',
    tags: ['semantic', 'language', 'association'],
    featured: true,
    cover: require('../../../assets/covers/contexto.webp'),
    coverLabel: 'Two speech bubbles with a question mark',
  },
  {
    id: 'connections',
    title: 'Connections',
    url: 'https://www.nytimes.com/games/connections',
    category: 'Word games',
    description:
      'Sort sixteen words into four groups. Watch for words that could fit more than one theme.',
    gameplay: 'daily',
    tags: ['NYT', 'groups', 'association'],
    cover: require('../../../assets/covers/connections.webp'),
    coverLabel: 'Four colored loops linked at the center',
  },
  {
    id: 'strands',
    title: 'Strands',
    url: 'https://www.nytimes.com/games/strands',
    category: 'Word games',
    description:
      'Trace related words through a grid of letters and find the word that spans the board.',
    gameplay: 'daily',
    tags: ['NYT', 'spangram', 'word search'],
    cover: require('../../../assets/covers/strands.webp'),
    coverLabel: 'A winding golden path spelling Tide',
  },
  {
    id: 'quordle',
    title: 'Quordle',
    url: 'https://www.merriam-webster.com/games/quordle/',
    category: 'Word games',
    description:
      'Solve four five-letter words at once. Every guess gives clues on all four boards.',
    gameplay: 'mixed',
    tags: ['spelling', 'Merriam-Webster', 'letters'],
    cover: require('../../../assets/covers/quordle.webp'),
    coverLabel: 'Four colorful letter tiles spelling Play',
  },
  {
    id: 'worldle',
    title: 'Worldle',
    url: 'https://worldle.teuteuf.fr/',
    category: 'Geography',
    description:
      'Identify a country or territory by its outline. Use distance and direction clues to narrow your guesses.',
    gameplay: 'mixed',
    tags: ['map', 'silhouette', 'countries'],
    cover: require('../../../assets/covers/worldle.webp'),
    coverLabel: 'A coral pin on a folded map',
  },
  {
    id: 'globle',
    title: 'Globle',
    url: 'https://globle-game.com/',
    category: 'Geography',
    description:
      'Find a mystery country on the globe. Warmer colors mean your guess is closer.',
    gameplay: 'daily',
    tags: ['countries', 'map', 'hot and cold'],
    cover: require('../../../assets/covers/globle.webp'),
    coverLabel: 'An orange globe with a glowing target',
  },
  {
    id: 'travle',
    title: 'Travle',
    url: 'https://travle.earth/',
    category: 'Geography',
    description:
      'Connect two countries by naming the places you would cross along the way.',
    gameplay: 'mixed',
    tags: ['borders', 'route', 'map'],
    cover: require('../../../assets/covers/travle.webp'),
    coverLabel: 'A paper plane following a route between two pins',
  },
  {
    id: 'timeguessr',
    title: 'TimeGuessr',
    url: 'https://timeguessr.com/',
    category: 'Geography',
    description:
      'Study a historical photograph, then pick where and when it was taken.',
    gameplay: 'mixed',
    tags: ['history', 'photos', 'dates'],
    cover: require('../../../assets/covers/timeguessr.webp'),
    coverLabel: 'A clock resting against a landscape photograph',
  },
  {
    id: 'framed',
    title: 'Framed',
    url: 'https://framed.wtf/',
    category: 'Trivia',
    description:
      'Name a movie from a still image. A new frame appears after each missed guess.',
    gameplay: 'daily',
    tags: ['film', 'cinema', 'photos'],
    cover: require('../../../assets/covers/framed.webp'),
    coverLabel: 'A movie clapperboard with a play triangle',
  },
  {
    id: 'sudoku',
    title: 'Sudoku',
    url: 'https://sudoku.com/',
    category: 'Logic',
    description:
      'Fill a nine-by-nine grid so each row, column and box contains the digits one through nine.',
    gameplay: 'mixed',
    tags: ['numbers', 'deduction', 'pencil'],
    cover: require('../../../assets/covers/sudoku.webp'),
    coverLabel: 'A pencil beside a partially filled number grid',
  },
  {
    id: '2048',
    title: '2048',
    url: 'https://play2048.co/',
    category: 'Casual',
    description:
      'Slide tiles to combine matching numbers. Make room for your next move as you build toward 2048.',
    gameplay: 'unlimited',
    tags: ['merge', 'math', 'logic'],
    cover: require('../../../assets/covers/2048.webp'),
    coverLabel: 'Two number tiles moving toward each other',
  },
  {
    id: 'infinite-craft',
    title: 'Infinite Craft',
    url: 'https://neal.fun/infinite-craft/',
    category: 'Creative',
    description:
      'Combine elements to discover new objects and ideas, then try mixing your discoveries.',
    gameplay: 'unlimited',
    tags: ['sandbox', 'alchemy', 'Neal'],
    cover: require('../../../assets/covers/infinite-craft.webp'),
    coverLabel: 'Three floating cubes meeting in a spark',
  },
]
export const catalogByUrl: ReadonlyMap<string, CatalogEntry> = new Map(
  catalog.map((entry) => [entry.url, entry]),
)
