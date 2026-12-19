import { expect, it, jest } from '@jest/globals'
import { splitNotices } from './notices'

it('keeps every notice accessible offline, including attribution after long license texts', () => {
  const text = jest.requireActual<() => string>('../../../plugins/notices')()
  const entries = splitNotices(text)
  expect(entries.length).toBeGreaterThan(50)
  for (const name of [
    'Hermes',
    'Apache License',
    'Community catalog',
    'react-native-webview',
    'Kotlin',
    'Boost',
    'Bolts Tasks 1.4.0',
    'LLVM libc++',
    'Material Icons',
    'React Native',
  ])
    expect(entries.some((x) => x.heading.includes(name))).toBe(true)
  const compact = (s: string) =>
    s
      .replace(/^={72}$/gm, '')
      .replace(/^===== (.+) =====$/gm, '$1')
      .replace(/\s+/g, '')
  expect(
    compact(
      entries.map((x) => [x.heading, ...x.paragraphs].join('\n')).join('\n'),
    ) === compact(text),
  ).toBe(true)
  expect(() => splitNotices('')).toThrow()
})
