import { useRef, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { ActionButton, CategoryChip } from '../../components/Controls'
import { Sheet } from '../../components/Sheet'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space, type } from '../../theme/tokens'
import {
  issueDraft,
  openIssue,
  reasons,
  validStatus,
  type Kind,
} from './report'

type Props = {
  label?: string
  initial?: Kind
  gameUrl?: string
  status?: number
}
export function ReportButton({
  label = 'Report game',
  initial = 'Other issue',
  gameUrl,
  status,
}: Props) {
  const [visible, show] = useState(false)
  return (
    <>
      <ActionButton
        label={label}
        primary={false}
        icon={initial === 'Suggest a game' ? 'add-circle-outline' : 'flag'}
        onPress={() => show(true)}
      />
      {visible && (
        <Draft
          initial={initial}
          gameUrl={gameUrl}
          status={status}
          close={() => show(false)}
        />
      )}
    </>
  )
}
function Draft({
  initial,
  gameUrl,
  status: initialStatus,
  close,
}: Props & { initial: Kind; close: () => void }) {
  const { colors } = useTheme()
  const [status] = useState(initialStatus)
  const [kind, choose] = useState<Kind>(initial)
  const [include, setInclude] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const opening = useRef(false)
  const suggestion = kind === 'Suggest a game'
  const draft = issueDraft(kind, gameUrl, include ? status : undefined)
  async function confirm() {
    if (opening.current) return
    opening.current = true
    setFailed(false)
    setBusy(true)
    const ok = await openIssue(kind, gameUrl, include ? status : undefined)
    if (ok) {
      close()
      return
    }
    opening.current = false
    setBusy(false)
    setFailed(true)
  }
  const muted = [type.body, { color: colors.muted }]
  return (
    <Sheet title={suggestion ? 'Suggest a game' : 'Report game'} close={close}>
      <ScrollView contentContainerStyle={{ gap: space.md }}>
        {!suggestion && (
          <>
            <Text style={muted}>Choose an issue</Text>
            <View
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}
            >
              {reasons.map((value) => (
                <CategoryChip
                  key={value}
                  label={value}
                  selected={kind === value}
                  onPress={() => choose(value)}
                />
              ))}
            </View>
            {validStatus(status) && (
              <CategoryChip
                icon={include ? 'check-box' : 'check-box-outline-blank'}
                label={'Include HTTP ' + status}
                selected={include}
                onPress={() => setInclude(!include)}
              />
            )}
          </>
        )}
        <Text style={[type.title, { color: colors.primary }]}>
          GitHub draft · nishantver1/browshelf-catalog
        </Text>
        <View
          style={{
            padding: space.md,
            gap: space.sm,
            borderRadius: radius.md,
            backgroundColor: colors.background,
          }}
        >
          <Text style={[type.title, { color: colors.text }]}>
            {draft.title}
          </Text>
          <Text style={[type.body, { color: colors.text }]}>{draft.body}</Text>
        </View>
        <Text style={muted}>
          Opening GitHub shares this draft in the link. It may appear in browser
          history. Edit it there and submit only if you want a public issue.
          Leave out private links, tokens, accounts and personal data.
        </Text>
        {failed && (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[type.body, { color: colors.error }]}
          >
            Could not open GitHub. Check your browser and try again.
          </Text>
        )}
        <ActionButton
          disabled={busy}
          label={busy ? 'Opening…' : 'Open draft on GitHub'}
          icon="open-in-new"
          onPress={() => void confirm()}
        />
        <ActionButton label="Cancel" primary={false} onPress={close} />
      </ScrollView>
    </Sheet>
  )
}
