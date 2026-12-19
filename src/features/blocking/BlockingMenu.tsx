import { useState } from 'react'
import { View, Text } from 'react-native'
import { ActionButton, CategoryChip } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { type, space } from '../../theme/tokens'
import type { BlockingControls } from './useBlocking'
import { nativeBlocking } from './availability'
import type { Override } from './preferences'

export function BlockingMenu({ controls }: { controls: BlockingControls }) {
  const { colors } = useTheme()
  const [expanded, setExpanded] = useState(false)
  const [failed, setFailed] = useState(false)
  const { policy, override, change, saved } = controls
  async function select(value: Override) {
    setFailed(false)
    try {
      await change(value)
    } catch {
      setFailed(true)
    }
  }
  return (
    <>
      <ActionButton
        label="Content blocking"
        primary={false}
        icon="shield"
        onPress={() => setExpanded(!expanded)}
      />
      {expanded && (
        <View style={{ gap: space.sm, padding: space.sm }}>
          <Text
            accessibilityLiveRegion="polite"
            style={[type.title, { color: colors.text }]}
          >
            Cosmetic filtering{' '}
            {policy.exempt
              ? 'off · allowed domain'
              : policy.cosmetic
                ? 'on'
                : 'off'}
          </Text>
          <Text style={[type.body, { color: colors.muted }]}>
            Network Blocking{' '}
            {nativeBlocking ? (policy.network ? 'on' : 'off') : 'unavailable'} ·{' '}
            {saved ? 'For this game' : 'For this session only'} ·{' '}
            {policy.popups
              ? 'Pop-up prompts suppressed'
              : 'New links require confirmation'}
          </Text>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}
          >
            {(['global', 'on', 'off'] as const).map((value) => (
              <CategoryChip
                key={value}
                label={
                  {
                    global: 'Follow global settings',
                    on: 'Always enable',
                    off: 'Always disable',
                  }[value]
                }
                selected={override === value}
                onPress={() => select(value)}
              />
            ))}
          </View>
          <Text style={[type.body, { color: colors.muted }]}>
            Uses the features selected in Settings. Allowed domains stay exempt
            from cosmetic and network filtering. If the game breaks, choose
            Always disable. Network changes affect future requests. A manual
            refresh may lose unsaved progress.
          </Text>
          {failed && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={{ color: colors.error }}
            >
              Could not save. Tap your choice to retry.
            </Text>
          )}
        </View>
      )}
    </>
  )
}
