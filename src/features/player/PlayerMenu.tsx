import { ReportButton } from '../community/ReportButton'
import { BlockingMenu } from '../blocking/BlockingMenu'
import { useState } from 'react'
import { Modal, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  ActionButton,
  CategoryChip,
  IconButton,
} from '../../components/Controls'
import type { PlayerPreferences } from '../../database/repository'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type, radius } from '../../theme/tokens'
import type { Player } from './usePlayer'

export type PreferencesProps = {
  preferences?: PlayerPreferences
  savePreferences?: (prefs: PlayerPreferences) => Promise<void>
}
export function PlayerMenu({
  player: p,
  preferences,
  savePreferences,
}: PreferencesProps & { player: Player }) {
  const { colors } = useTheme()
  const [draft, setDraft] = useState(preferences)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  function act(action?: () => void) {
    if (saving) return
    p.setMenu(false)
    action?.()
  }
  async function save() {
    if (!draft || !savePreferences || saving) return
    setSaving(true)
    try {
      await savePreferences(draft)
      p.setMenu(false)
    } catch {
      setFailed(true)
      setSaving(false)
    }
  }
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => act()}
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
            backgroundColor: colors.surface,
            maxWidth: 540,
            width: '100%',
            alignSelf: 'center',
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
          }}
          contentContainerStyle={{ padding: space.lg, gap: space.sm }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text
              selectable
              accessibilityRole="header"
              style={[type.title, { flex: 1, color: colors.text }]}
            >
              {p.hostname}
            </Text>
            <IconButton
              label="Close options"
              icon="close"
              onPress={() => act()}
            />
          </View>
          <BlockingMenu controls={p.blocking} />
          <ReportButton gameUrl={p.launchUrl} status={p.httpStatus} />
          {p.blocking.pending && (
            <ActionButton
              primary={false}
              icon="open-in-new"
              label="Review new window"
              onPress={() => act(p.blocking.review)}
            />
          )}
          {p.canForward && (
            <ActionButton
              primary={false}
              label="Next page"
              icon="arrow-forward"
              onPress={() => act(p.forward)}
            />
          )}
          <ActionButton
            primary={false}
            label="Return to game start"
            icon="home"
            onPress={() => act(p.home)}
          />
          <ActionButton
            primary={false}
            label="Open in browser"
            icon="open-in-new"
            onPress={() => act(p.browser)}
          />
          <ActionButton
            primary={false}
            label="Copy current URL"
            icon="content-copy"
            onPress={() => act(p.copy)}
          />
          <ActionButton
            primary={false}
            label="Exit player"
            icon="exit-to-app"
            onPress={() => act(p.close)}
          />
          <Text
            accessibilityRole="header"
            style={[type.title, { color: colors.text, marginTop: space.sm }]}
          >
            Player preferences
          </Text>
          {draft ? (
            <>
              <Text style={[type.body, { color: colors.muted }]}>
                Applies the next time you launch this game. Desktop mode changes
                the browser identity. Sites may still show a mobile layout.
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: space.sm,
                }}
              >
                <CategoryChip
                  icon="fullscreen"
                  label="Start fullscreen"
                  selected={draft.fullscreen}
                  onPress={() =>
                    setDraft({ ...draft, fullscreen: !draft.fullscreen })
                  }
                />
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: space.sm,
                }}
              >
                {(['mobile', 'desktop'] as const).map((agent) => (
                  <CategoryChip
                    key={agent}
                    label={agent === 'mobile' ? 'Mobile' : 'Desktop'}
                    selected={draft.agent === agent}
                    onPress={() => setDraft({ ...draft, agent })}
                  />
                ))}
              </View>
              {failed && (
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={{ color: colors.error }}
                >
                  Could not save preferences. Try again.
                </Text>
              )}
              <ActionButton
                label={saving ? 'Saving…' : 'Save preferences'}
                icon="check"
                onPress={save}
              />
            </>
          ) : (
            <Text style={[type.body, { color: colors.muted }]}>
              Add this game to your library to save player preferences.
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}
