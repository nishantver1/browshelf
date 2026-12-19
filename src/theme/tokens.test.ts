import { describe, expect, it } from '@jest/globals'

import { palettes, resolveTheme } from './tokens'

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('theme', () => {
  it('honours explicit preferences and follows changes in system mode', () => {
    expect(resolveTheme('dark', 'light')).toBe('dark')
    expect(resolveTheme('light', 'dark')).toBe('light')
    expect(resolveTheme('system', 'dark')).toBe('dark')
    expect(resolveTheme('system', 'light')).toBe('light')
    expect(resolveTheme('system', null)).toBe('dark')
  })

  it.each(Object.entries(palettes))(
    '%s text pairs meet 4.5:1 contrast',
    (_, colors) => {
      const pairs = [
        [colors.text, colors.background],
        [colors.text, colors.surface],
        [colors.text, colors.selected],
        [colors.muted, colors.background],
        [colors.muted, colors.surface],
        [colors.onPrimary, colors.primary],
        [colors.primary, colors.surface],
        [colors.primary, colors.selected],
        [colors.success, colors.background],
        [colors.error, colors.errorSurface],
        [colors.error, colors.surface],
      ]
      for (const pair of pairs) {
        const [darker, lighter] = pair.map(luminance).sort((a, b) => a - b)
        expect((lighter + 0.05) / (darker + 0.05)).toBeGreaterThanOrEqual(4.5)
      }
    },
  )
})
