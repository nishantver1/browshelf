import { StyleSheet } from 'react-native'

const dark = {
  background: '#141218',
  surface: '#211D29',
  elevated: '#2E2838',
  primary: '#C9B6FF',
  onPrimary: '#251440',
  text: '#E8E0F0',
  muted: '#B8B1C4',
  selected: '#493B65',
  border: '#51495E',
  outline: '#82778F',
  error: '#FFB4AB',
  errorSurface: '#461F27',
  success: '#A3E1B5',
  disabled: '#82798E',
  scrim: '#00000099',
}

export type Colors = typeof dark

const light: Colors = {
  background: '#FCF8FF',
  surface: '#F2ECFA',
  elevated: '#EAE1F4',
  primary: '#5C3F97',
  onPrimary: '#FFFFFF',
  text: '#241B2E',
  muted: '#5C5067',
  selected: '#E6D9FF',
  border: '#D1C4DE',
  outline: '#82738F',
  error: '#941C27',
  errorSurface: '#FFDFE0',
  success: '#215E37',
  disabled: '#756980',
  scrim: '#22152C70',
}

export const palettes = { dark, light }
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 }
export const elevation = { raised: 3 }
export const touchTarget = 48

export const type = StyleSheet.create({
  display: { fontSize: 38, fontWeight: '700', letterSpacing: -1.25 },
  heading: { fontSize: 22, fontWeight: '700', letterSpacing: -0.35 },
  title: { fontSize: 16, fontWeight: '700' },
  body: { fontSize: 15 },
  label: { fontSize: 13, fontWeight: '600' },
})

export type ThemeMode = 'system' | 'light' | 'dark'

export function resolveTheme(
  mode: ThemeMode,
  system: 'light' | 'dark' | null | undefined,
) {
  return mode === 'system' ? (system ?? 'dark') : mode
}
