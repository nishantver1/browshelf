import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, View } from 'react-native'
import { IconButton } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { space, type, radius } from '../../theme/tokens'
import { type CatalogEntry, modeLabel } from '../catalog/catalog'
import { CatalogCover } from '../catalog/CatalogCover'

type Actions = {
  entry: CatalogEntry
  saved: boolean
  busy: boolean
  details: () => void
  play: () => void
  add: () => void
}
export function CatalogCard({
  entry,
  saved,
  busy,
  details,
  play,
  add,
  posterWidth,
}: Actions & { posterWidth?: number }) {
  const { colors } = useTheme()
  const poster = !!posterWidth
  return (
    <View
      style={{
        width: posterWidth,
        flexDirection: poster ? 'column' : 'row',
        alignItems: 'center',
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        padding: space.sm,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${entry.title}, ${entry.category}, ${modeLabel[entry.gameplay]}${saved ? ', in Library' : ''}. Game details`}
        onPress={details}
        style={({ pressed }) => ({
          flexGrow: 1,
          flexShrink: poster ? 0 : 1,
          flexBasis: poster ? 'auto' : 0,
          alignSelf: 'stretch',
          alignItems: poster ? 'flex-start' : 'center',
          flexDirection: poster ? 'column' : 'row',
          gap: space.sm,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <CatalogCover
          entry={entry}
          width={posterWidth ? posterWidth - 2 * space.sm - 2 : 56}
        />
        <View style={{ flexShrink: 1, gap: space.xs }}>
          <Text style={[type.title, { color: colors.text }]}>
            {entry.title}
          </Text>
          <Text style={[type.label, { color: colors.muted }]}>
            {poster ? entry.category : modeLabel[entry.gameplay]}
          </Text>
          {saved && (
            <Text style={[type.label, { color: colors.success }]}>
              In Library
            </Text>
          )}
        </View>
      </Pressable>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          alignSelf: poster ? 'stretch' : 'center',
          marginTop: poster ? space.xs : 0,
        }}
      >
        {saved ? (
          poster && (
            <View
              style={{
                width: 48,
                overflow: 'hidden',
                alignItems: 'center',
              }}
            >
              <MaterialIcons
                name="check-circle"
                color={colors.success}
                size={22}
              />
            </View>
          )
        ) : (
          <IconButton
            label={'Add ' + entry.title + ' to Library'}
            icon="playlist-add"
            disabled={busy}
            onPress={add}
          />
        )}
        <View
          style={{
            backgroundColor: colors.selected,
            borderRadius: radius.pill,
          }}
        >
          <IconButton
            label={'Play ' + entry.title}
            icon="play-arrow"
            onPress={play}
          />
        </View>
      </View>
    </View>
  )
}
