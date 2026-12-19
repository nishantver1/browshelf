import { BlockingIndicator } from '../blocking/BlockingIndicator'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { IconButton } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type } from '../../theme/tokens'
import type { Player } from './usePlayer'

export function PlayerToolbar({
  title,
  player: p,
}: {
  title: string
  player: Player
}) {
  const { colors } = useTheme()
  const { width, fontScale } = useWindowDimensions()
  const compact = width < 425 || fontScale > 1.3
  return (
    <View
      style={{
        flexWrap: 'wrap',
        flexDirection: 'row',
        alignItems: 'center',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
      }}
    >
      <IconButton
        label="Previous page"
        icon="arrow-back"
        disabled={!p.canBack}
        onPress={p.back}
      />
      {!compact && (
        <IconButton
          label="Next page"
          icon="arrow-forward"
          disabled={!p.canForward}
          onPress={p.forward}
        />
      )}
      <View
        style={{
          minWidth: 90,
          flex: 1,
          paddingVertical: space.xs,
          paddingHorizontal: space.xs,
        }}
      >
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[type.title, { color: colors.text }]}
        >
          {title}
        </Text>
        <Text
          numberOfLines={1}
          ellipsizeMode="middle"
          style={[type.label, { color: colors.muted }]}
        >
          {p.hostname}
        </Text>
      </View>
      <BlockingIndicator
        session={p.blocking.session}
        active={p.blocking.policy.network}
      />
      <IconButton label="Refresh page" icon="refresh" onPress={p.refresh} />
      <IconButton
        label="Hide player controls"
        icon="fullscreen"
        onPress={() => p.setFullscreen(true)}
      />
      <IconButton
        label="More options"
        icon="more-vert"
        onPress={() => p.setMenu(true)}
      />
    </View>
  )
}
