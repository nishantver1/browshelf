import { ReportButton } from '../community/ReportButton'
import { useRef } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { WebView } from 'react-native-webview'
import { IconButton, ActionButton } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type, radius } from '../../theme/tokens'
import { PlayerToolbar } from './PlayerToolbar'
import { PlayerMenu, type PreferencesProps } from './PlayerMenu'
import { usePlayer, type Player } from './usePlayer'

export function GamePlayer({
  url,
  title,
  close,
  ...options
}: PreferencesProps & { url: string; title: string; close: () => void }) {
  const { colors } = useTheme()
  const webViewRef = useRef<WebView<unknown>>(null)
  const p = usePlayer(webViewRef, url, options.preferences, close)
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      {!p.fullscreen && <PlayerToolbar title={title} player={p} />}
      <View style={{ flex: 1 }}>
        {!p.gone && (
          <WebView<unknown>
            key={p.generation}
            ref={webViewRef}
            renderLoading={() => <View />}
            source={p.source}
            {...p.config}
            {...p.events}
            style={{ backgroundColor: colors.background }}
            importantForAccessibility={
              p.failed ? 'no-hide-descendants' : 'auto'
            }
          />
        )}
        {p.loading && !p.failed && (
          <ActivityIndicator
            pointerEvents="none"
            accessibilityLabel="Loading page"
            color={colors.primary}
            style={{
              position: 'absolute',
              alignSelf: 'center',
              top: space.sm,
              backgroundColor: colors.surface,
              padding: space.sm,
              borderRadius: radius.pill,
            }}
          />
        )}
        {p.failed ? (
          <PlayerError player={p} />
        ) : p.notice ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              padding: space.sm,
              backgroundColor: colors.surface,
            }}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={[type.label, { flex: 1, color: colors.text }]}
            >
              {p.notice}
            </Text>
            <IconButton
              label="Dismiss message"
              icon="close"
              onPress={p.dismiss}
            />
          </View>
        ) : null}
        {p.blocking.pending &&
          !p.blocking.policy.popups &&
          !p.blocking.pending.reviewOnly &&
          !p.failed && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                padding: space.sm,
              }}
            >
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Review new window"
                  primary={false}
                  icon="open-in-new"
                  onPress={p.blocking.review}
                />
              </View>
              <IconButton
                label="Dismiss new window"
                icon="close"
                onPress={p.blocking.dismiss}
              />
            </View>
          )}
        {p.fullscreen && (
          <View
            style={{
              position: 'absolute',
              right: space.sm,
              top: space.sm,
              backgroundColor: colors.surface,
              borderRadius: radius.pill,
              elevation: 3,
            }}
          >
            <IconButton
              label="Show player controls"
              icon="fullscreen-exit"
              onPress={() => p.setFullscreen(false)}
            />
          </View>
        )}
      </View>
      {p.menu && <PlayerMenu player={p} {...options} />}
    </SafeAreaView>
  )
}

function PlayerError({ player: p }: { player: Player }) {
  const { colors } = useTheme()
  return (
    <ScrollView
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: 'center',
        padding: space.xl,
        paddingTop: 64,
        gap: space.md,
      }}
    >
      <Text style={[type.heading, { color: colors.text }]}>{p.hostname}</Text>
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[type.body, { color: colors.error }]}
      >
        {p.failed}
      </Text>
      <ActionButton label="Retry" icon="refresh" onPress={p.refresh} />
      <ActionButton
        primary={false}
        label="Open in browser"
        icon="open-in-new"
        onPress={p.browser}
      />
      <ActionButton
        primary={false}
        label="Content blocking and options"
        icon="tune"
        onPress={() => p.setMenu(true)}
      />
      <ReportButton
        gameUrl={p.launchUrl}
        initial="WebView loading failure"
        label="Report WebView issue"
        status={p.httpStatus}
      />
      <ActionButton
        primary={false}
        label="Exit player"
        icon="exit-to-app"
        onPress={p.close}
      />
    </ScrollView>
  )
}
