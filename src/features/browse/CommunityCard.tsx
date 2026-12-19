import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, View } from 'react-native'
import { IconButton } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space, type } from '../../theme/tokens'
import { catalogByUrl } from '../catalog/catalog'
import type { Entry } from '../catalogs/discovery'
import { GameCover } from '../library/GameCard'

export function Artwork({ game }: Entry) {
  const { colors } = useTheme()
  const cover = catalogByUrl.get(game.url)?.cover
  if (cover) return <GameCover compact game={{ ...game, cover }} />
  const icon =
    game.category === 'Anime'
      ? 'movie'
      : /word|letter/i.test(game.category)
        ? 'spellcheck'
        : /geo|world/i.test(game.category)
          ? 'public'
          : /puzzle|logic/i.test(game.category)
            ? 'extension'
            : /trivia|quiz/i.test(game.category)
              ? 'quiz'
              : /creative|art/i.test(game.category)
                ? 'palette'
                : 'sports-esports'
  return (
    <View
      style={{
        width: 62,
        height: 62,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.selected,
        borderRadius: radius.sm,
      }}
    >
      <MaterialIcons name={icon} size={32} color={colors.primary} />
    </View>
  )
}

export function CommunityCard({
  item,
  inLibrary,
  marked,
  limitReached,
  details,
  toggle,
}: {
  item: Entry
  inLibrary: boolean
  marked: boolean
  limitReached: boolean
  details: () => void
  toggle: () => void
}) {
  const { colors } = useTheme()
  const muted = [type.label, { color: colors.muted }]
  const { game, source } = item
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderColor: marked ? colors.primary : colors.border,
        borderWidth: 1,
        borderRadius: radius.md,
        padding: space.sm,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          'Details for ' +
          game.title +
          ', ' +
          game.category +
          ', ' +
          source.catalog.name +
          (inLibrary ? ', in Library' : '')
        }
        onPress={details}
        style={({ pressed }) => ({
          backgroundColor: pressed ? colors.selected : undefined,
          borderRadius: radius.sm,
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
        })}
      >
        <Artwork {...item} />
        <View style={{ flex: 1, gap: space.xs }}>
          <Text style={[type.title, { color: colors.text }]}>{game.title}</Text>
          <Text style={muted}>
            {game.category}
            {game.daily ? ' · Daily' : ''}
          </Text>
          <Text
            numberOfLines={2}
            style={[type.label, { color: colors.primary }]}
          >
            {source.catalog.name}
          </Text>
          {inLibrary && (
            <Text style={[type.label, { color: colors.success }]}>
              In Library
            </Text>
          )}
        </View>
      </Pressable>
      {!inLibrary && (
        <IconButton
          icon={marked ? 'check-box' : 'check-box-outline-blank'}
          label={(marked ? 'Deselect ' : 'Select ') + game.title}
          selected={marked}
          disabled={!marked && limitReached}
          onPress={toggle}
        />
      )}
    </View>
  )
}
