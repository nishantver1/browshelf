import {
  Modal,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { URL } from 'react-native-url-polyfill'
import { ActionButton, IconButton } from '../../components/Controls'
import { useTheme, useReducedMotion } from '../../theme/ThemeProvider'
import { radius, space, type } from '../../theme/tokens'
import { modeLabel, type CatalogEntry } from './catalog'
import { CatalogCover } from './CatalogCover'

export function GameDetailsSheet({
  entry,
  saved,
  busy,
  error,
  add,
  play,
  close,
}: {
  entry: CatalogEntry
  saved: boolean
  busy: boolean
  error: string
  add: () => void
  play: () => void
  close: () => void
}) {
  const { colors } = useTheme()
  const reduceMotion = useReducedMotion()
  const { height, width } = useWindowDimensions()
  return (
    <Modal
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.scrim,
          justifyContent: 'flex-end',
        }}
      >
        <ScrollView
          accessibilityViewIsModal
          style={{
            flexGrow: 0,
            alignSelf: 'center',
            width: '100%',
            maxWidth: 560,
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
          }}
          contentContainerStyle={{ gap: space.md, padding: space.lg }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text
              accessibilityRole="header"
              style={[type.heading, { flex: 1, color: colors.text }]}
            >
              {entry.title}
            </Text>
            <IconButton
              label="Close game details"
              icon="close"
              onPress={close}
            />
          </View>
          <View style={{ alignSelf: 'center' }}>
            <CatalogCover
              entry={entry}
              width={Math.min(192, height * 0.24, width * 0.54)}
            />
          </View>
          <Text style={[type.title, { color: colors.primary }]}>
            {entry.category} · {modeLabel[entry.gameplay]}
          </Text>
          <Text style={[type.body, { color: colors.text }]}>
            {entry.description}
          </Text>
          <Text selectable style={[type.label, { color: colors.muted }]}>
            {new URL(entry.url).hostname}
          </Text>
          <ActionButton label="Play" icon="play-arrow" onPress={play} />
          {saved ? (
            <Text
              accessibilityLiveRegion="polite"
              style={[
                type.title,
                { textAlign: 'center', color: colors.success },
              ]}
            >
              In Library
            </Text>
          ) : (
            <>
              <ActionButton
                disabled={busy}
                label={busy ? 'Adding…' : 'Add to Library'}
                icon="playlist-add"
                primary={false}
                onPress={add}
              />
              <Text
                style={[
                  type.label,
                  { textAlign: 'center', color: colors.muted },
                ]}
              >
                You can play without saving this game.
              </Text>
            </>
          )}
          {!!error && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[type.body, { color: colors.error }]}
            >
              {error}
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}
