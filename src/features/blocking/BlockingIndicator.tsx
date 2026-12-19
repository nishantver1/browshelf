import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { AppState, Pressable, Text } from 'react-native'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space, touchTarget, type } from '../../theme/tokens'
import { counterModule } from './statistics'

// Keep polling state in this small toolbar child, never in the WebView owner.
export function BlockingIndicator({
  session,
  active,
}: {
  session: string
  active: boolean
}) {
  const { colors } = useTheme()
  const router = useRouter()
  const [count, setCount] = useState<number>()
  useFocusEffect(
    useCallback(() => {
      const api = counterModule
      if (!api) return
      let current = true
      let pending = false
      async function update() {
        if (!current || pending || AppState.currentState !== 'active' || !api)
          return
        pending = true
        try {
          const next = await api.sessionCount(session)
          if (current) setCount(next)
        } catch {
          if (current) setCount(undefined)
        } finally {
          pending = false
        }
      }
      void update()
      const timer = setInterval(() => void update(), 2000)
      return () => {
        current = false
        clearInterval(timer)
      }
    }, [session]),
  )
  if (!counterModule) return null
  const color = active ? colors.primary : colors.muted
  const status = active ? 'On' : 'Off'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Network blocking ${status}. ${count === undefined ? 'Count unavailable' : count + ' requests blocked this session'}. View statistics`}
      onPress={() => router.push('/statistics')}
      style={({ pressed }) => ({
        minWidth: touchTarget,
        maxWidth: 96,
        minHeight: touchTarget,
        paddingHorizontal: space.xs,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.selected : colors.surface,
        borderRadius: radius.sm,
      })}
    >
      <MaterialIcons
        name={active ? 'shield' : 'remove-moderator'}
        color={color}
        size={17}
      />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[type.label, { color }]}
      >
        {status} · {count ?? '–'}
      </Text>
    </Pressable>
  )
}
