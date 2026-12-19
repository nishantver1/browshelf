import type { ReactNode } from 'react'
import { Modal, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { IconButton } from './Controls'
import { SectionHeader } from './Headings'
import { useTheme, useReducedMotion } from '../theme/ThemeProvider'
import { radius, space } from '../theme/tokens'
export function Sheet({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const { colors } = useTheme()
  const reduceMotion = useReducedMotion()
  return (
    <Modal
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={close}
    >
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: colors.scrim,
        }}
      >
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: '94%',
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
            padding: space.lg,
            gap: space.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <SectionHeader title={title} />
            </View>
            <IconButton icon="close" label="Close" onPress={close} />
          </View>
          {children}
        </View>
      </SafeAreaView>
    </Modal>
  )
}
