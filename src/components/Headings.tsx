import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { useTheme } from '../theme/ThemeProvider'
import { space, type } from '../theme/tokens'

export function ScreenHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  const { colors } = useTheme()
  return (
    <View style={styles.header}>
      <View style={styles.copy}>
        <Text
          accessibilityRole="header"
          style={[type.display, { color: colors.text }]}
        >
          {title}
        </Text>
        {subtitle && (
          <Text style={[type.body, { color: colors.muted }]}>{subtitle}</Text>
        )}
      </View>
      {action}
    </View>
  )
}

export function SectionHeader({ title }: { title: string }) {
  const { colors } = useTheme()
  return (
    <Text
      accessibilityRole="header"
      style={[type.heading, { color: colors.text }]}
    >
      {title}
    </Text>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  copy: { flex: 1, gap: space.xs },
})
