import { expect, it } from '@jest/globals'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { cosmeticScript } from './cosmetic'
import { selectors } from './selectors'

const html = readFileSync(
  join(__dirname, '../../../fixtures/blocking.html'),
  'utf8',
)
it('hides only mock ads, handles later insertions and restores them without changing game state', () => {
  // No subresource fetching or fixture script execution. Only evaluate bundled strings.
  const dom = new JSDOM(html, {
    url: 'https://fixture.example/',
    runScripts: 'outside-only',
  })
  const { window } = dom
  const { document } = window
  const hidden = (element: Element) =>
    window.getComputedStyle(element).display === 'none'
  const ads = [...document.querySelectorAll('[data-hide]')]
  const game = [...document.querySelectorAll('[data-keep]')]
  expect(ads).toHaveLength(selectors.length)
  expect(game.length).toBeGreaterThan(5)
  expect(ads.some(hidden)).toBe(false)
  window.eval(cosmeticScript(true))
  const style = document.querySelector('style')
  window.eval(cosmeticScript(true))
  expect(document.querySelectorAll('style')).toHaveLength(1)
  expect(document.querySelector('style')).toBe(style)
  expect(ads.every(hidden)).toBe(true)
  expect(game.some(hidden)).toBe(false)
  const late = document.createElement('div')
  late.dataset.advertisement = 'true'
  document.body.append(late)
  expect(hidden(late)).toBe(true)
  window.eval(cosmeticScript(false))
  window.eval(cosmeticScript(false))
  expect(document.querySelector('style')).toBeNull()
  expect([...ads, late].some(hidden)).toBe(false)
  expect(document.getElementById('score')?.textContent).toBe('Score 42')
  window.close()
})
it('leaves unrelated elements with a colliding ID untouched', () => {
  const { window } = new JSDOM('<div id="browshelf-cosmetic-v1">Game</div>', {
    url: 'https://fixture.example/',
    runScripts: 'outside-only',
  })
  window.eval(cosmeticScript(true))
  window.eval(cosmeticScript(false))
  expect(window.document.body.textContent).toBe('Game')
  expect(window.document.querySelector('style')).toBeNull()
  window.close()
})
it('only selects fixed bundled scripts without website data or a bridge', () => {
  for (const enabled of [true, false]) {
    expect(cosmeticScript(enabled)).not.toMatch(
      /postMessage|ReactNativeWebView|innerHTML|setInterval|MutationObserver|eval\(|fetch\(/,
    )
  }
})

it('restricts remote selectors to empty noninteractive slots on the intended host', () => {
  const { window } = new JSDOM(
    '<div id="ad-slot"></div><div class="advertisement"><canvas></canvas></div><div role="button" class="advertisement"></div><iframe></iframe>',
    { url: 'https://game.example/', runScripts: 'outside-only' },
  )
  const doc = window.document
  const hidden = (element: Element) =>
    window.getComputedStyle(element).display === 'none'
  const extra = [
    '#ad-slot',
    '.advertisement',
    'iframe',
    'canvas',
    '.container',
    '*',
    '.ad-slot{}body',
    '##+js(unsafe)',
  ]
  window.eval(cosmeticScript(true, extra, 'other.example'))
  expect(doc.querySelector('style')).toBeNull()
  const script = cosmeticScript(true, extra, 'game.example')
  expect(script).not.toContain('unsafe')
  window.eval(script)
  const slot = doc.getElementById('ad-slot')!
  expect(hidden(slot)).toBe(true)
  expect(
    [...doc.querySelectorAll('.advertisement,iframe,canvas')].some(hidden),
  ).toBe(false)
  const late = doc.createElement('aside')
  late.className = 'advertisement'
  doc.body.appendChild(late)
  expect(hidden(late)).toBe(true)
  late.appendChild(doc.createElement('button'))
  expect(hidden(late)).toBe(false)
  window.eval(cosmeticScript(true, [], 'game.example'))
  expect(hidden(slot)).toBe(false)
  window.eval(script)
  window.eval(cosmeticScript(false))
  expect(hidden(slot)).toBe(false)
  window.close()
})
