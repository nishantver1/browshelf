import { useRef, useState } from 'react'
import { Alert, ScrollView, Text, TextInput, View } from 'react-native'
import { ActionButton, IconButton } from '../../components/Controls'
import { Sheet } from '../../components/Sheet'
import type { BulkAction } from '../../database/bulk'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space, touchTarget, type } from '../../theme/tokens'
import { useLibrary } from './LibraryProvider'

function count(n: number) {
  return n === 1 ? '1 game' : n + ' games'
}

export function BulkToolbar({
  ids,
  visible,
  select,
  close,
}: {
  ids: string[]
  visible: string[]
  select: (ids: string[]) => void
  close: () => void
}) {
  const { colors } = useTheme()
  const { bulk } = useLibrary()
  const [panel, show] = useState<'actions' | 'category' | 'delete'>()
  const [category, setCategory] = useState('')
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const dismiss = () => {
    if (!locked.current) show(undefined)
  }
  async function apply(action: BulkAction) {
    if (locked.current || !ids.length) return
    locked.current = true
    setBusy(true)
    try {
      const { affected, skipped, synced } = await bulk(ids, action)
      const summary =
        action.kind === 'delete'
          ? `Deleted ${count(affected)}.`
          : action.kind === 'category'
            ? `Moved ${count(affected)} to ${action.value.trim()}.`
            : action.kind === 'favourite'
              ? `${action.value ? 'Added' : 'Removed'} ${count(affected)} ${action.value ? 'to' : 'from'} favourites.`
              : `${action.value ? 'Enabled' : 'Disabled'} reminders for ${count(affected)}.`
      Alert.alert(
        !affected
          ? 'No changes'
          : !synced || skipped
            ? 'Partially complete'
            : 'Done',
        [
          summary,
          skipped
            ? `Skipped ${count(skipped)} without a reminder schedule.`
            : '',
          !synced
            ? 'Changes saved. Check notification access and reopen BrowShelf to retry scheduling.'
            : '',
        ]
          .filter(Boolean)
          .join(' '),
      )
      close()
    } catch {
      locked.current = false
      setBusy(false)
      Alert.alert(
        'Changes failed',
        'No changes were saved. Check storage and your selection, then try again.',
      )
    }
  }
  const n = ids.length
  return (
    <View
      style={{
        backgroundColor: colors.selected,
        padding: space.sm,
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      <IconButton icon="close" label="Close selection" onPress={close} />
      <Text
        accessibilityLiveRegion="polite"
        style={[type.title, { color: colors.text, flex: 1, minWidth: 76 }]}
      >
        {n} selected
      </Text>
      <IconButton
        icon="select-all"
        label="Select all visible games"
        disabled={!visible.length}
        onPress={() => select(visible)}
      />
      <IconButton
        icon="deselect"
        label="Deselect all"
        disabled={!n}
        onPress={() => select([])}
      />
      <IconButton
        icon="more-vert"
        label="Bulk actions"
        disabled={!n}
        onPress={() => show('actions')}
      />
      {panel && (
        <Sheet
          close={dismiss}
          title={
            panel === 'delete'
              ? `Delete ${count(n)}?`
              : panel === 'category'
                ? 'Change category'
                : n + ' selected'
          }
        >
          <ScrollView
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: space.md }}
          >
            {busy ? (
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: colors.text }}
              >
                Saving changes…
              </Text>
            ) : panel === 'actions' ? (
              <>
                <ActionButton
                  primary={false}
                  icon="star"
                  label="Add to favourites"
                  onPress={() => apply({ kind: 'favourite', value: true })}
                />
                <ActionButton
                  primary={false}
                  icon="star-border"
                  label="Remove from favourites"
                  onPress={() => apply({ kind: 'favourite', value: false })}
                />
                <ActionButton
                  primary={false}
                  icon="folder"
                  label="Change category"
                  onPress={() => show('category')}
                />
                <ActionButton
                  primary={false}
                  icon="notifications"
                  label="Enable existing reminders"
                  onPress={() => apply({ kind: 'reminder', value: true })}
                />
                <ActionButton
                  primary={false}
                  icon="notifications-off"
                  label="Disable existing reminders"
                  onPress={() => apply({ kind: 'reminder', value: false })}
                />
                <ActionButton
                  primary={false}
                  icon="delete-outline"
                  label="Delete selected games"
                  onPress={() => show('delete')}
                />
              </>
            ) : panel === 'category' ? (
              <>
                <TextInput
                  autoFocus
                  accessibilityLabel="Category name"
                  returnKeyType="done"
                  value={category}
                  onChangeText={setCategory}
                  maxLength={100}
                  style={[
                    type.body,
                    {
                      color: colors.text,
                      borderWidth: 1,
                      borderColor: colors.outline,
                      borderRadius: radius.sm,
                      padding: space.md,
                      minHeight: touchTarget,
                    },
                  ]}
                />
                {category.trim() ? (
                  <ActionButton
                    label="Apply category"
                    onPress={() =>
                      apply({ kind: 'category', value: category.trim() })
                    }
                  />
                ) : (
                  <Text style={{ color: colors.muted }}>
                    Enter an existing or new category.
                  </Text>
                )}
              </>
            ) : (
              <>
                <Text style={[type.body, { color: colors.text }]}>
                  This permanently removes the selected games, their reminders
                  and per-game statistics. Overall blocking statistics, catalog
                  entries and website sessions stay intact.
                </Text>
                <ActionButton
                  primary={false}
                  label="Cancel"
                  onPress={dismiss}
                />
                <ActionButton
                  icon="delete"
                  label={`Delete ${count(n)}`}
                  onPress={() => apply({ kind: 'delete' })}
                />
              </>
            )}
          </ScrollView>
        </Sheet>
      )}
    </View>
  )
}
