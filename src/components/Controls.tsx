import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import type { ComponentProps } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'

import { useTheme } from '../theme/ThemeProvider'
import { elevation, radius, space, touchTarget, type } from '../theme/tokens'

export type IconName = ComponentProps<typeof MaterialIcons>['name']

type ActionProps = {
  label: string
  icon?: IconName
  onPress: () => void
  selected?: boolean
}

export function IconButton({
  label,
  icon,
  onPress,
  selected,
  disabled = false,
}: ActionProps & { icon: IconName; disabled?: boolean }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.icon,
        {
          backgroundColor:
            pressed || selected ? colors.selected : 'transparent',
        },
      ]}
    >
      <MaterialIcons
        accessible={false}
        importantForAccessibility="no"
        name={icon}
        size={23}
        color={
          disabled ? colors.disabled : selected ? colors.primary : colors.text
        }
      />
    </Pressable>
  )
}

export function CategoryChip({ label, icon, onPress, selected }: ActionProps) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.chipTouch, pressed && styles.pressed]}
    >
      <Text
        style={[
          type.label,
          styles.chip,
          {
            color: selected ? colors.text : colors.muted,
            backgroundColor: selected ? colors.selected : colors.surface,
            borderColor: selected ? colors.primary : colors.outline,
          },
        ]}
      >
        {icon && (
          <MaterialIcons
            accessible={false}
            importantForAccessibility="no"
            name={icon}
            size={15}
          />
        )}
        {icon ? ' ' : ''}
        {label}
      </Text>
    </Pressable>
  )
}

export function ActionButton({
  label,
  icon,
  onPress,
  primary = true,
  disabled = false,
}: ActionProps & { primary?: boolean; disabled?: boolean }) {
  const { colors } = useTheme()
  const foreground = primary ? colors.onPrimary : colors.primary
  return (
    <Pressable
      disabled={disabled}
      accessibilityState={{ disabled }}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        disabled && styles.pressed,
        { backgroundColor: primary ? colors.primary : colors.selected },
        pressed && styles.pressed,
      ]}
    >
      {icon && (
        <MaterialIcons
          accessible={false}
          importantForAccessibility="no"
          name={icon}
          size={20}
          color={foreground}
        />
      )}
      <Text style={[type.title, styles.actionText, { color: foreground }]}>
        {label}
      </Text>
    </Pressable>
  )
}

export function FloatingActionButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add game"
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: colors.primary },
        pressed && styles.pressed,
      ]}
    >
      <MaterialIcons
        accessible={false}
        importantForAccessibility="no"
        name="add"
        size={24}
        color={colors.onPrimary}
      />
      <Text style={[type.title, { color: colors.onPrimary }]}>Add game</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  icon: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTouch: {
    minWidth: touchTarget,
    maxWidth: '100%',
    minHeight: touchTarget,
    justifyContent: 'center',
  },
  chip: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  action: {
    minHeight: touchTarget,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  actionText: { flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.78 },
  fab: {
    position: 'absolute',
    bottom: space.lg,
    right: space.xl,
    minHeight: 56,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    elevation: elevation.raised,
  },
})
