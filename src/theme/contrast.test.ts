import { expect, it } from '@jest/globals'
import { palettes, touchTarget } from './tokens'
function luminance(hex: string) {
  const linear = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}
function contrast(a: string, b: string) {
  const l = luminance(a),
    r = luminance(b)
  return (Math.max(l, r) + 0.05) / (Math.min(l, r) + 0.05)
}
it.each(['dark', 'light'] as const)(
  'keeps %s labels legible on selected and plain surfaces',
  (mode) => {
    const c = palettes[mode]
    for (const bg of [c.surface, c.selected, c.background, c.elevated]) {
      for (const fg of [c.text, c.muted, c.primary])
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c.error, c.surface)).toBeGreaterThanOrEqual(4.5)
    expect(touchTarget).toBeGreaterThanOrEqual(48)
  },
)
