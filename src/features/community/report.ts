import { Linking } from 'react-native'
import { catalogByUrl } from '../catalog/catalog'
import { openExternal } from '../player/policy'
import publicGames from './publicGames.json'

export const project = 'https://github.com/nishantver1/browshelf-catalog'
export const guidelines = project + '/blob/main/CONTRIBUTING.md'
export const reasons = [
  'Incorrect URL',
  'Website unavailable',
  'WebView loading failure',
  'Content blocking compatibility issue',
  'Incorrect game information',
  'Duplicate game',
  'Other issue',
] as const
export type Reason = (typeof reasons)[number]
export type Kind = Reason | 'Suggest a game'

// Treat the original URL solely as an exact local lookup key. Neither the key
// nor any text supplied by a website, third-party source or Library is sent.
const titles = new Map(Object.entries(publicGames))
export function publicTitle(key?: string) {
  if (!key) return undefined
  return titles.get(key) ?? catalogByUrl.get(key)?.title
}
export function validStatus(value?: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 400 &&
    value <= 599
  )
}
export function issueDraft(
  kind: Kind,
  gameUrl?: string,
  approvedStatus?: number,
) {
  const suggestion = kind === 'Suggest a game'
  if (!suggestion && !reasons.includes(kind))
    throw new Error('Unknown report type')
  const game = suggestion ? undefined : publicTitle(gameUrl)
  const compatibility =
    kind === 'WebView loading failure' ||
    kind === 'Content blocking compatibility issue'
  const title = game ? kind + ' — ' + game : kind
  const lines = suggestion
    ? [
        'Game name:',
        'Public HTTPS homepage:',
        'How to play:',
        'Category and daily or replay modes:',
      ]
    : [
        'Issue: ' + kind,
        'Game: ' + (game ?? '[add public name on GitHub]'),
        ...(validStatus(approvedStatus)
          ? ['HTTP status: ' + approvedStatus]
          : []),
        ...(compatibility
          ? [
              'Player: BrowShelf Android WebView',
              'Does it work in an external browser?',
            ]
          : []),
        'What happened?',
        'Expected result:',
        'Steps to reproduce:',
      ]
  const body = lines.join('\n\n')
  const url =
    project +
    '/issues/new?title=' +
    encodeURIComponent(title) +
    '&body=' +
    encodeURIComponent(body)
  return { title, body, url }
}
export function openIssue(
  kind: Kind,
  gameUrl?: string,
  approvedStatus?: number,
) {
  const draft = issueDraft(kind, gameUrl, approvedStatus)
  return openExternal(draft.url, (target) => Linking.openURL(target))
}
export function openGitHub(url: string) {
  if (url !== project && url !== guidelines) return Promise.resolve(false)
  return openExternal(url, (target) => Linking.openURL(target))
}
