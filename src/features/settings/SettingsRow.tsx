import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import type { PropsWithChildren, ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import type { IconName } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type } from '../../theme/tokens'

export function SettingsRow({
  icon,
  title,
  description,
  children,
}: PropsWithChildren<{
  icon: IconName
  title: ReactNode
  description?: string
}>) {
  const { colors } = useTheme()
  return (
    <View style={styles.row}>
      <MaterialIcons
        accessible={false}
        importantForAccessibility="no"
        name={icon}
        size={23}
        color={colors.primary}
      />
      <View style={styles.content}>
        {typeof title === 'string' ? (
          <Text style={[type.title, { color: colors.text }]}>{title}</Text>
        ) : (
          title
        )}
        {description && (
          <Text style={[type.body, { color: colors.muted }]}>
            {description}
          </Text>
        )}
        {children && <View style={styles.options}>{children}</View>}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, padding: space.lg },
  content: { flex: 1, gap: space.xs },
  options: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm },
})
