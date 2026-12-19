import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'

import { IconButton } from '../../components/Controls'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space, type } from '../../theme/tokens'
import type { Game } from './library'

type Props = {
  game: Game
  reminder?: boolean
  checked?: boolean
  onSelect?: () => void
  onPlay: () => void
  onManage?: () => void
  onFavourite?: () => void
}

export function GameCover({
  game,
  compact,
}: {
  game: Game
  compact?: boolean
}) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.cover,
        compact && styles.thumbnail,
        { backgroundColor: colors.selected },
      ]}
    >
      {game.cover ? (
        <Image
          accessible={false}
          source={game.cover}
          style={styles.coverImage}
        />
      ) : (
        <MaterialIcons
          name="sports-esports"
          size={compact ? 28 : 46}
          color={colors.primary}
        />
      )}
    </View>
  )
}

function GameDetails({ game, reminder }: Pick<Props, 'game' | 'reminder'>) {
  const { colors } = useTheme()
  return (
    <View style={styles.details}>
      <Text style={[type.title, { color: colors.text }]}>
        {reminder && (
          <MaterialIcons
            name="notifications"
            size={16}
            color={colors.primary}
          />
        )}{' '}
        {game.title}
      </Text>
      <Text style={[type.label, { color: colors.muted }]}>{game.category}</Text>
    </View>
  )
}

function FavouriteButton({
  game,
  onFavourite,
}: Pick<Props, 'game'> & Required<Pick<Props, 'onFavourite'>>) {
  return (
    <IconButton
      icon={game.favourite ? 'star' : 'star-border'}
      label={
        game.favourite
          ? `Remove ${game.title} from favourites`
          : `Favourite ${game.title}`
      }
      selected={!!game.favourite}
      onPress={onFavourite}
    />
  )
}

export function GameCard({
  game,
  reminder,
  checked,
  onSelect,
  onPlay,
  onManage,
  onFavourite,
}: Props) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: checked ? colors.selected : colors.surface,
          borderColor: checked ? colors.primary : colors.border,
        },
      ]}
    >
      <Pressable
        accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
        accessibilityState={checked === undefined ? undefined : { checked }}
        accessibilityHint={
          checked === undefined && onSelect
            ? 'Long press to select games'
            : undefined
        }
        accessibilityLabel={`${checked === undefined ? 'Play' : checked ? 'Deselect' : 'Select'} ${game.title}, ${game.category}${reminder ? ', reminder enabled' : ''}`}
        onLongPress={onSelect}
        onPress={checked === undefined ? onPlay : onSelect}
        style={({ pressed }) => [
          styles.cardPlay,
          pressed && { backgroundColor: colors.elevated },
        ]}
      >
        <GameCover game={game} />
        <View style={styles.cardMeta}>
          <GameDetails reminder={reminder} game={game} />
        </View>
      </Pressable>
      {checked !== undefined && (
        <View
          pointerEvents="none"
          style={[
            styles.cardAction,
            { backgroundColor: colors.surface, padding: space.xs },
          ]}
        >
          <MaterialIcons
            name={checked ? 'check-box' : 'check-box-outline-blank'}
            size={26}
            color={colors.primary}
          />
        </View>
      )}
      {onManage && (
        <View
          style={{
            position: 'absolute',
            top: space.sm,
            left: space.sm,
            backgroundColor: colors.surface,
            borderRadius: radius.pill,
          }}
        >
          <IconButton
            label={`Manage ${game.title}`}
            icon="more-vert"
            onPress={onManage}
          />
        </View>
      )}
      {onFavourite && (
        <View style={[styles.cardAction, { backgroundColor: colors.surface }]}>
          <FavouriteButton game={game} onFavourite={onFavourite} />
        </View>
      )}
    </View>
  )
}

export function GameListItem({
  game,
  reminder,
  checked,
  onSelect,
  onPlay,
  onManage,
  onFavourite,
}: Props) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.list,
        {
          backgroundColor: checked ? colors.selected : colors.surface,
          borderColor: checked ? colors.primary : colors.border,
        },
      ]}
    >
      <Pressable
        accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
        accessibilityState={checked === undefined ? undefined : { checked }}
        accessibilityHint={
          checked === undefined && onSelect
            ? 'Long press to select games'
            : undefined
        }
        accessibilityLabel={`${checked === undefined ? 'Play' : checked ? 'Deselect' : 'Select'} ${game.title}, ${game.category}${reminder ? ', reminder enabled' : ''}`}
        onLongPress={onSelect}
        onPress={checked === undefined ? onPlay : onSelect}
        style={({ pressed }) => [
          styles.listPlay,
          pressed && { backgroundColor: colors.elevated },
        ]}
      >
        {checked !== undefined && (
          <MaterialIcons
            name={checked ? 'check-box' : 'check-box-outline-blank'}
            size={26}
            color={colors.primary}
          />
        )}
        <GameCover game={game} compact />
        <GameDetails reminder={reminder} game={game} />
      </Pressable>
      {onManage && (
        <IconButton
          label={`Manage ${game.title}`}
          icon="more-vert"
          onPress={onManage}
        />
      )}
      {checked !== undefined ? null : onFavourite ? (
        <FavouriteButton game={game} onFavourite={onFavourite} />
      ) : (
        <MaterialIcons
          name="play-arrow"
          size={24}
          color={colors.primary}
          style={styles.listIcon}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: radius.md,
  },
  cardPlay: { flex: 1 },
  cover: {
    aspectRatio: 1.05,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbnail: { width: 62, height: 62, borderRadius: radius.sm },
  cardMeta: { padding: space.md },
  coverImage: { width: '100%', height: '100%' },
  cardAction: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    borderRadius: radius.pill,
  },
  details: { flexShrink: 1, gap: space.xs },
  list: {
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: radius.md,
  },
  listPlay: {
    flex: 1,
    padding: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  listIcon: { marginRight: space.md },
})
