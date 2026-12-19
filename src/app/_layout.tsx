import { NotificationRouting } from '../features/reminders/NotificationRouting'
import { NavigationBar } from 'expo-navigation-bar'
import { Stack } from 'expo-router'
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from 'expo-router/react-navigation'
import { StatusBar } from 'expo-status-bar'

import { LibraryProvider } from '../features/library/LibraryProvider'
import { useTheme, useReducedMotion } from '../theme/ThemeProvider'

function RootNavigator() {
  const { colors, dark } = useTheme()
  const reduceMotion = useReducedMotion()
  const base = dark ? DarkTheme : DefaultTheme
  return (
    <NavigationThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          background: colors.background,
          card: colors.surface,
          border: colors.border,
          text: colors.text,
          primary: colors.primary,
          notification: colors.error,
        },
      }}
    >
      <StatusBar style={dark ? 'light' : 'dark'} />
      <NavigationBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: reduceMotion ? 'none' : 'default',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="player" />
      </Stack>
      <NotificationRouting />
    </NavigationThemeProvider>
  )
}

export default function RootLayout() {
  return (
    <LibraryProvider>
      <RootNavigator />
    </LibraryProvider>
  )
}
