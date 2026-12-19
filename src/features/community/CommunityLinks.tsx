import { Alert, View, Text } from 'react-native'
import { ActionButton } from '../../components/Controls'
import { space, type } from '../../theme/tokens'
import { useTheme } from '../../theme/ThemeProvider'
import { guidelines, project, openGitHub } from './report'
import { ReportButton } from './ReportButton'

async function visit(url: string) {
  if (!(await openGitHub(url)))
    Alert.alert(
      'Could not open GitHub',
      'Check that an external browser is available.',
    )
}
export function CommunityLinks() {
  const { colors } = useTheme()
  return (
    <View style={{ padding: space.lg, gap: space.sm }}>
      <Text style={[type.body, { color: colors.muted }]}>
        Help maintain the game catalog. Review a draft here before opening
        GitHub. Only issues you submit on GitHub become public.
      </Text>
      <ReportButton label="Suggest a game" initial="Suggest a game" />
      <ReportButton
        label="Report a broken game"
        initial="Website unavailable"
      />
      <ReportButton
        label="Report WebView compatibility issues"
        initial="WebView loading failure"
      />
      <ActionButton
        label="Contribute on GitHub"
        icon="open-in-new"
        primary={false}
        onPress={() => void visit(project)}
      />
      <ActionButton
        label="View contribution guidelines"
        icon="menu-book"
        primary={false}
        onPress={() => void visit(guidelines)}
      />
    </View>
  )
}
