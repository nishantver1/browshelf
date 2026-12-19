import { ReminderEditor, ReminderActions } from '../reminders/ReminderEditor'
import { useState } from 'react'
import { Modal, ScrollView, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ActionButton } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type, radius } from '../../theme/tokens'
import { useLibrary } from './LibraryProvider'
import type { Game } from './library'

export function GameMenu({
  game,
  close,
  edit,
  play,
}: {
  game: Game
  close: () => void
  edit: () => void
  play: () => void
}) {
  const { colors } = useTheme()
  const { remove, toggleFavourite } = useLibrary()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function erase() {
    if (busy) return
    setBusy(true)
    try {
      await remove(game.id)
      close()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }
  function cancel() {
    if (!busy) close()
  }
  const [editing, setEditing] = useState(false)
  if (editing) return <ReminderEditor id={game.id} close={close} />
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={cancel}
    >
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: 'center',
          backgroundColor: colors.scrim,
          padding: space.lg,
        }}
      >
        <ScrollView
          accessibilityViewIsModal
          style={{
            flexGrow: 0,
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
          }}
          contentContainerStyle={{ gap: space.md, padding: space.lg }}
        >
          <Text
            accessibilityRole="header"
            style={[type.heading, { color: colors.text }]}
          >
            {confirm ? 'Delete ' + game.title + '?' : game.title}
          </Text>
          {confirm ? (
            <>
              <Text style={[type.body, { color: colors.text }]}>
                This removes the game from your library. Website cookies and
                data will stay on your device.
              </Text>
              {failed && (
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={{ color: colors.error }}
                >
                  Could not delete this game. Try again.
                </Text>
              )}
              <ActionButton
                label={busy ? 'Deleting…' : 'Confirm deletion'}
                icon="delete"
                onPress={erase}
              />
            </>
          ) : (
            <>
              <ActionButton
                label="Play game"
                icon="play-arrow"
                onPress={play}
              />
              <ActionButton
                primary={false}
                label="Edit details"
                icon="edit"
                onPress={edit}
              />
              <ActionButton
                primary={false}
                label={
                  game.favourite
                    ? 'Remove from favourites'
                    : 'Add to favourites'
                }
                icon="star"
                onPress={() => {
                  toggleFavourite(game.id)
                  close()
                }}
              />
              <ReminderActions id={game.id} edit={() => setEditing(true)} />
              <ActionButton
                primary={false}
                label="Delete game"
                icon="delete"
                onPress={() => setConfirm(true)}
              />
            </>
          )}
          <ActionButton primary={false} label="Cancel" onPress={cancel} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}
