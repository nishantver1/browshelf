import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { StyleSheet, Text, View } from 'react-native'

import { useTheme } from '../theme/ThemeProvider'
import { radius, space, type } from '../theme/tokens'
import { ActionButton, type IconName } from './Controls'

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName
  title: string
  message: string
  action?: { label: string; onPress: () => void }
}) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.badge, { backgroundColor: colors.selected }]}>
        <MaterialIcons
          accessible={false}
          importantForAccessibility="no"
          name={icon}
          size={28}
          color={colors.primary}
        />
      </View>
      <Text
        accessibilityRole="header"
        style={[type.heading, styles.center, { color: colors.text }]}
      >
        {title}
      </Text>
      <Text style={[type.body, styles.center, { color: colors.muted }]}>
        {message}
      </Text>
      {action && <ActionButton {...action} />}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.xl,
    alignItems: 'center',
    gap: space.md,
  },
  badge: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
})
