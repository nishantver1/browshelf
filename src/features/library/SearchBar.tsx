import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { StyleSheet, TextInput, View } from 'react-native'

import { IconButton } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space, touchTarget, type } from '../../theme/tokens'

export function SearchBar({
  value,
  onChange,
  label = 'Search library',
  autoFocus = true,
}: {
  label?: string
  autoFocus?: boolean
  value: string
  onChange: (value: string) => void
}) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.outline },
      ]}
    >
      <MaterialIcons
        accessible={false}
        importantForAccessibility="no"
        name="search"
        size={21}
        color={colors.muted}
      />
      <TextInput
        autoFocus={autoFocus}
        accessibilityLabel={label}
        autoCapitalize="none"
        returnKeyType="search"
        value={value}
        onChangeText={onChange}
        placeholder="Search games"
        placeholderTextColor={colors.muted}
        style={[type.body, styles.input, { color: colors.text }]}
      />
      {value !== '' && (
        <IconButton
          label="Clear search"
          icon="close"
          onPress={() => onChange('')}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    borderWidth: 1,
    borderRadius: radius.pill,
  },
  input: { flex: 1, minHeight: touchTarget, paddingRight: space.md },
})
