import type { PropsWithChildren } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useTheme } from '../theme/ThemeProvider'
import { space } from '../theme/tokens'

export function Screen({
  children,
  footer,
}: PropsWithChildren<{ footer?: React.ReactNode }>) {
  const { colors } = useTheme()
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {children}
        {footer && <View style={styles.footerSpace} />}
      </ScrollView>
      {footer}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.xxl,
    gap: space.lg,
  },
  footerSpace: { height: 56 },
})
