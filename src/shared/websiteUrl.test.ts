import { describe, expect, it } from '@jest/globals'

import { websiteUrl } from './websiteUrl'

describe('websiteUrl', () => {
  it.each([
    [' https://krillion.io ', 'https://krillion.io/'],
    [
      'http://example.com/play?q=a%2Fb#game',
      'http://example.com/play?q=a%2Fb#game',
    ],
  ])('accepts the playable URL %s', (input, expected) => {
    expect(websiteUrl(input)).toBe(expected)
  })

  it.each([
    '',
    'https://',
    'https://user:password@example.com/',
    'file:///example',
    'intent://example',
    'javascript:void(0)',
  ])('rejects invalid or unsupported input %s', (input) => {
    expect(websiteUrl(input)).toBeNull()
  })
})
