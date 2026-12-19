import { Alert, Linking } from 'react-native'
import { expect, it, jest } from '@jest/globals'
import { allowed, normalizeDomain } from './domains'
import { defaults, readSettings } from './preferences'
import { effectivePolicy, networkId } from './policy'
import { popupRequest, reviewPopup } from './popup'

it('defaults to opt-in and handles corrupt saved values conservatively', () => {
  for (const raw of [
    null,
    'bad',
    '{"enabled":true}',
    JSON.stringify({ ...defaults, enabled: true, domains: ['*.'] }),
  ]) {
    expect(readSettings(raw)).toEqual(defaults)
  }
  expect(effectivePolicy(defaults, 'global', 'game.example')).toEqual({
    cosmetic: false,
    popups: false,
    network: false,
    exempt: false,
  })
})
it('normalizes and deduplicates exact and wildcard domains', () => {
  expect(
    readSettings(
      JSON.stringify({
        ...defaults,
        domains: [' Word.Example. ', 'word.example', '*.WORD.EXAMPLE'],
      }),
    ).domains,
  ).toEqual(['word.example', '*.word.example'])
})
it.each([
  'https://example.org',
  'example.org:443',
  'example.org/path',
  'user@example.org',
  'example..org',
  '-x.org',
  'x-.org',
  '*.org',
  'foo.*.org',
  'foo*.org',
  '*.',
  '192.168.1.1',
  'a b.example',
  'a'.repeat(64) + '.org',
])('rejects invalid domain %s', (input) =>
  expect(normalizeDomain(input)).toBeNull(),
)
it('matches exact hosts by default with explicit descendant opt-in', () => {
  expect(allowed('EXAMPLE.org.', ['example.org'])).toBe(true)
  expect(allowed('a.example.org', ['example.org'])).toBe(false)
  expect(allowed('example.org', ['*.example.org'])).toBe(false)
  expect(allowed('a.b.example.org', ['*.example.org'])).toBe(true)
  for (const other of [
    'notexample.org',
    'example.org.unrelated.org',
    'example-org.com',
  ])
    expect(allowed(other, ['example.org', '*.example.org'])).toBe(false)
})
it('overrides the master switch independently of selected feature switches', () => {
  expect(effectivePolicy(defaults, 'on', 'game.example')).toMatchObject({
    cosmetic: true,
    popups: true,
  })
  expect(
    effectivePolicy({ ...defaults, enabled: true }, 'off', 'game.example'),
  ).toMatchObject({ cosmetic: false, popups: false })
  expect(
    effectivePolicy({ ...defaults, cosmetic: false }, 'on', 'game.example'),
  ).toMatchObject({ cosmetic: false, popups: true })
  expect(
    effectivePolicy(
      { ...defaults, enabled: true, popups: false },
      'global',
      'game.example',
    ),
  ).toMatchObject({ cosmetic: true, popups: false })
})
it('exempts the redirected host from cosmetics even with always enable', () => {
  const settings = { ...defaults, domains: ['login.example'] }
  expect(effectivePolicy(settings, 'on', 'game.example').cosmetic).toBe(true)
  expect(effectivePolicy(settings, 'on', 'login.example')).toEqual({
    network: false,
    exempt: true,
    cosmetic: false,
    popups: true,
  })
})
it.each([true, false])(
  'never offers unsafe windows with pop-up suppression %s',
  (block) => {
    for (const target of [
      'intent://app',
      'javascript:alert(1)',
      'file:///tmp',
      'https://a:b@example.org',
      'about:blank',
    ])
      expect(popupRequest(target, block)).toBeNull()
    expect(popupRequest('https://EXAMPLE.org/login?x=1#return', block)).toEqual(
      { target: 'https://example.org/login?x=1#return', reviewOnly: block },
    )
  },
)

it('only dispatches an external link after explicit confirmation', () => {
  const dialog = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  const launch = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  try {
    reviewPopup('intent://untrusted')
    expect(dialog).not.toHaveBeenCalled()
    reviewPopup('https://EXAMPLE.org/play?x=1#level')
    const buttons = dialog.mock.calls[0][2]
    expect(buttons?.[0].style).toBe('cancel')
    expect(launch).not.toHaveBeenCalled()
    buttons?.[1].onPress?.()
    expect(launch).toHaveBeenCalledTimes(1)
    expect(launch).toHaveBeenCalledWith('https://example.org/play?x=1#level')
  } finally {
    dialog.mockRestore()
    launch.mockRestore()
  }
})

it('keeps legacy switches and requires explicit network opt-in', () => {
  const legacy = {
    enabled: true,
    cosmetic: false,
    popups: true,
    domains: ['game.example'],
  }
  for (const network of [undefined, 'true', 1, null]) {
    const saved = readSettings(JSON.stringify({ ...legacy, network }))
    expect(saved).toEqual({ ...defaults, ...legacy, network: false })
    expect(networkId(saved, 'on')).toBeUndefined()
  }
})

it('applies game overrides before native document and resource exemptions', () => {
  const settings = {
    ...defaults,
    network: true,
    domains: ['game.example', '*.ads.example'],
  }
  const id = 'browshelf-network-v1:game.example,*.ads.example'
  expect(networkId(settings, 'global')).toBeUndefined()
  expect(networkId(settings, 'on')).toBe(id)
  expect(networkId({ ...settings, enabled: true }, 'global')).toBe(id)
  expect(networkId({ ...settings, enabled: true }, 'off')).toBeUndefined()
  expect(effectivePolicy(settings, 'on', 'game.example')).toMatchObject({
    network: false,
    cosmetic: false,
    popups: true,
  })
  expect(
    effectivePolicy({ ...settings, cosmetic: false }, 'on', 'other.example'),
  ).toMatchObject({ network: true, cosmetic: false })
})

it('keeps community lists off on upgrades and normalizes custom blocks', () => {
  expect(
    readSettings(
      JSON.stringify({
        ...defaults,
        easyList: 'yes',
        easyPrivacy: 1,
        blocked: [
          '*.Ads.Example.',
          'bad url',
          '*.ads.example',
          'tracker.example',
        ],
      }),
    ),
  ).toEqual({ ...defaults, blocked: ['*.ads.example', 'tracker.example'] })
  const enabled = {
    ...defaults,
    network: true,
    enabled: true,
    easyList: true,
    easyPrivacy: true,
    blocked: ['tracker.example'],
    domains: ['game.example'],
  }
  expect(networkId(enabled, 'global')).toBe(
    'browshelf-network-v1:game.example;tracker.example;3',
  )
  expect(networkId({ ...enabled, easyList: false }, 'on')).toBe(
    'browshelf-network-v1:game.example;tracker.example;2',
  )
  expect(networkId(enabled, 'off')).toBeUndefined()
})
