import {
  createContext,
  useState,
  useEffect,
  useContext,
  type PropsWithChildren,
} from 'react'
import { AccessibilityInfo, useColorScheme } from 'react-native'

import { palettes, resolveTheme, type Colors, type ThemeMode } from './tokens'

const ThemeContext = createContext<{
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
  dark: boolean
  colors: Colors
} | null>(null)

export function ThemeProvider({
  children,
  mode,
  setMode,
}: PropsWithChildren<{
  mode: ThemeMode
  setMode: (value: ThemeMode) => void
}>) {
  const scheme = resolveTheme(mode, useColorScheme())
  return (
    <ThemeContext.Provider
      value={{
        mode,
        setMode,
        dark: scheme === 'dark',
        colors: palettes[scheme],
      }}
    >
      <MotionProvider>{children}</MotionProvider>
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const theme = useContext(ThemeContext)
  if (!theme) throw new Error('ThemeProvider is required.')
  return theme
}

const MotionContext = createContext(true)
export function useReducedMotion() {
  return useContext(MotionContext)
}
function MotionProvider({ children }: PropsWithChildren) {
  const [reduceMotion, setReduced] = useState(true)
  useEffect(() => {
    let current = true
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (value) => {
        current = false
        setReduced(value)
      },
    )
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (current) setReduced(value)
      })
      .catch(() => {})
    return () => {
      current = false
      subscription.remove()
    }
  }, [])
  return (
    <MotionContext.Provider value={reduceMotion}>
      {children}
    </MotionContext.Provider>
  )
}
