import { useRef, useState, type ComponentRef } from 'react'
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { ActionButton, IconButton } from '../../components/Controls'
import { SectionHeader } from '../../components/Headings'
import { InputError } from '../../database/repository'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space, touchTarget, type } from '../../theme/tokens'
import { useLibrary } from './LibraryProvider'
import type { Game } from './library'

export function AddGameModal({
  game,
  onClose,
  onSaved,
}: {
  game?: Game
  onClose: () => void
  onSaved: (game: Game, play: boolean) => void
}) {
  const { colors, dark } = useTheme()
  const { saveGame } = useLibrary()
  const [name, setName] = useState(game?.title ?? '')
  const [url, setUrl] = useState(game?.url ?? '')
  const [category, setCategory] = useState(game?.category ?? 'Custom websites')
  const saving = useRef(false)
  const [error, setError] = useState('')
  const urlInput = useRef<ComponentRef<typeof TextInput>>(null)
  const fieldStyle = [
    type.body,
    styles.input,
    {
      color: colors.text,
      borderColor: colors.outline,
      backgroundColor: colors.background,
    },
  ]

  function close() {
    if (!saving.current) onClose()
  }
  async function save(play: boolean) {
    if (saving.current) return
    saving.current = true
    Keyboard.dismiss()
    try {
      const saved = await saveGame({ title: name, url, category }, game?.id)
      onSaved(saved, play)
    } catch (error) {
      setError(
        error instanceof InputError
          ? error.message
          : 'Unable to save. Check free storage and try again.',
      )
    } finally {
      saving.current = false
    }
  }
  return (
    <Modal
      visible
      transparent
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaView style={[styles.overlay, { backgroundColor: colors.scrim }]}>
        <KeyboardAvoidingView behavior="height" style={styles.keyboard}>
          <View
            accessibilityViewIsModal
            style={[styles.sheet, { backgroundColor: colors.surface }]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.form}
            >
              <View style={styles.header}>
                <SectionHeader title={game ? 'Edit game' : 'Add game'} />
                <IconButton label="Close form" icon="close" onPress={close} />
              </View>
              <Text style={[type.label, { color: colors.text }]}>
                Game name
              </Text>
              <TextInput
                accessibilityLabel="Game name"
                style={fieldStyle}
                value={name}
                placeholder="e.g. Daily puzzle"
                placeholderTextColor={colors.muted}
                keyboardAppearance={dark ? 'dark' : 'light'}
                maxLength={100}
                returnKeyType="next"
                onSubmitEditing={() => urlInput.current?.focus()}
                onChangeText={(value) => {
                  setName(value)
                  setError('')
                }}
              />
              <Text style={[type.label, { color: colors.text }]}>
                Website URL
              </Text>
              <TextInput
                ref={urlInput}
                accessibilityLabel="Website URL"
                style={fieldStyle}
                value={url}
                placeholder="https://example.com"
                placeholderTextColor={colors.muted}
                keyboardAppearance={dark ? 'dark' : 'light'}
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={() => save(false)}
                onChangeText={(value) => {
                  setUrl(value)
                  setError('')
                }}
              />
              <Text style={[type.label, { color: colors.text }]}>Category</Text>
              <TextInput
                accessibilityLabel="Category"
                style={fieldStyle}
                value={category}
                maxLength={100}
                selectTextOnFocus
                onChangeText={(value) => {
                  setCategory(value)
                  setError('')
                }}
                onSubmitEditing={() => save(false)}
              />
              {error !== '' && (
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={[type.body, { color: colors.error }]}
                >
                  {error}
                </Text>
              )}
              <ActionButton
                label={game ? 'Save changes' : 'Add to library'}
                icon={game ? 'save' : 'add'}
                onPress={() => save(false)}
              />
              <ActionButton
                label={game ? 'Save and play' : 'Add and play'}
                icon="play-arrow"
                primary={false}
                onPress={() => save(true)}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  keyboard: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '100%',
    alignSelf: 'center',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  form: { padding: space.xl, gap: space.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  input: {
    minHeight: touchTarget,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
})
