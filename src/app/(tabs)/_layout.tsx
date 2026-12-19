import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Tabs } from 'expo-router'
import { StyleSheet, useWindowDimensions, View } from 'react-native'

import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { IconName } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, type } from '../../theme/tokens'

function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  const { colors } = useTheme()
  return (
    <View
      style={[styles.icon, focused && { backgroundColor: colors.selected }]}
    >
      <MaterialIcons
        accessible={false}
        importantForAccessibility="no"
        name={name}
        size={23}
        color={focused ? colors.primary : colors.muted}
      />
    </View>
  )
}

export default function TabLayout() {
  const { colors } = useTheme()
  const { fontScale } = useWindowDimensions()
  const { bottom } = useSafeAreaInsets()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: type.label,
        tabBarAllowFontScaling: true,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          height: bottom + 42 + Math.ceil(18 * Math.max(1, fontScale)),
          borderTopColor: colors.border,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Library',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="collections-bookmark" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="browse"
        options={{
          title: 'Browse',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="explore" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="settings" focused={focused} />
          ),
        }}
      />
    </Tabs>
  )
}

const styles = StyleSheet.create({
  icon: {
    width: 54,
    height: 29,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
