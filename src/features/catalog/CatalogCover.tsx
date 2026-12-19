import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Image, View } from 'react-native'
import { useTheme } from '../../theme/ThemeProvider'
import { radius } from '../../theme/tokens'
import type { CatalogEntry } from './catalog'

export function CatalogCover({
  entry,
  width,
}: {
  entry: CatalogEntry
  width: number
}) {
  const { colors } = useTheme()
  const [failed, setFailed] = useState(false)
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={entry.title + '. ' + entry.coverLabel}
      style={{
        width,
        aspectRatio: 10 / 11,
        borderRadius: radius.sm,
        backgroundColor: colors.selected,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {entry.cover && !failed ? (
        <Image
          accessible={false}
          source={entry.cover}
          resizeMode="contain"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <MaterialIcons name="sports-esports" size={36} color={colors.primary} />
      )}
    </View>
  )
}
