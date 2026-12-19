import { Alert, Linking } from 'react-native'
import { URL } from 'react-native-url-polyfill'
import { openExternal } from '../player/policy'
import { websiteUrl } from '../../shared/websiteUrl'
export function popupRequest(raw: string, block: boolean) {
  const target = typeof raw === 'string' ? websiteUrl(raw) : null
  if (!target) return null
  return { target, reviewOnly: block }
}

export function reviewPopup(raw: string) {
  const target = websiteUrl(raw)
  if (!target) return
  Alert.alert('Open ' + new URL(target).hostname + ' externally?', target, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Open link',
      onPress: () => {
        void openExternal(target, (url) => Linking.openURL(url)).then((ok) => {
          if (!ok)
            Alert.alert(
              'Could not open link',
              'Check that a browser is installed.',
            )
        })
      },
    },
  ])
}
