import { officialUrl, officialId } from '../catalogs/official'
import { useSources } from './useSources'
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import { ActionButton, IconButton } from '../../components/Controls'
import { SectionHeader } from '../../components/Headings'
import { useTheme } from '../../theme/ThemeProvider'
import { type, space, radius, touchTarget } from '../../theme/tokens'
import { downloadsAvailable } from '../catalogs/service'
import { maxSources, type catalogRepository } from '../catalogs/repository'
import type { Source } from '../catalogs/types'

export function Sources({
  initial,
  repo,
}: {
  initial: Source[]
  repo: ReturnType<typeof catalogRepository>
}) {
  const { colors } = useTheme()
  const {
    sources,
    url,
    setUrl,
    preview,
    busy,
    downloading,
    error,
    notice,
    errors,
    scroll,
    cancel,
    refresh,
    remove,
    inspect,
    confirm,
    discard,
    toggle,
  } = useSources(initial, repo)
  const available = downloadsAvailable()
  const enabled = sources.filter((s) => s.enabled)
  const card = {
    padding: space.lg,
    gap: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  }
  const muted = [type.body, { color: colors.muted }]
  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.lg, gap: space.md }}
    >
      <Text style={muted}>
        Only add third-party sources you trust. HTTPS protects the connection
        but does not verify the catalog author or games.
      </Text>
      {available &&
        !preview &&
        !sources.some(
          (s) => s.url === officialUrl || s.catalog.id === officialId,
        ) && (
          <View style={card}>
            <Text style={[type.label, { color: colors.primary }]}>
              OPTIONAL SOURCE
            </Text>
            <SectionHeader title="BrowShelf Official" />
            <Text style={muted}>
              Check the live catalog on GitHub to see its current games. Preview
              does not install it.
            </Text>
            <Text selectable style={muted}>
              {officialUrl}
            </Text>
            {!busy && (
              <ActionButton
                primary={false}
                icon="visibility"
                label="Preview official catalog"
                onPress={() => inspect(officialUrl)}
              />
            )}
          </View>
        )}
      {!available ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[type.body, { color: colors.error }]}
        >
          Downloads require an updated BrowShelf Android APK. Cached catalogs
          remain available.
        </Text>
      ) : !preview ? (
        <View style={card}>
          <SectionHeader title="Add a source" />
          <TextInput
            accessibilityLabel="HTTPS catalog URL"
            placeholder="https://example.org/games.json"
            placeholderTextColor={colors.muted}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            value={url}
            onChangeText={setUrl}
            style={[
              type.body,
              {
                minHeight: touchTarget,
                paddingHorizontal: space.md,
                color: colors.text,
                borderColor: colors.outline,
                borderRadius: radius.sm,
                borderWidth: 1,
              },
            ]}
          />
          {!busy && (
            <ActionButton
              icon="visibility"
              label="Preview catalog"
              onPress={() => inspect(url)}
            />
          )}
        </View>
      ) : (
        <View style={card}>
          <Text style={[type.label, { color: colors.primary }]}>
            {preview.recommended
              ? 'RECOMMENDED · VERIFIED PREVIEW'
              : 'THIRD-PARTY PREVIEW'}
          </Text>
          <SectionHeader title={preview.catalog.name} />
          <Text style={muted}>
            By {preview.catalog.author} · {preview.catalog.games.length} games ·
            v{preview.catalog.version}
          </Text>
          <Text style={[type.body, { color: colors.text }]}>
            {preview.catalog.description}
          </Text>
          <Text selectable style={muted}>
            {preview.url}
          </Text>
          {!busy && (
            <>
              <ActionButton
                label="Confirm and add source"
                icon="add"
                onPress={confirm}
              />
              <ActionButton
                label="Discard preview"
                primary={false}
                onPress={discard}
              />
            </>
          )}
        </View>
      )}
      {!!busy && (
        <View style={{ gap: space.sm }}>
          <ActivityIndicator color={colors.primary} />
          <Text accessibilityLiveRegion="polite" style={muted}>
            {busy}
          </Text>
          {downloading && (
            <ActionButton
              label="Cancel download"
              primary={false}
              onPress={cancel}
            />
          )}
        </View>
      )}
      {!!error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[type.body, { color: colors.error }]}
        >
          {error}
        </Text>
      )}
      {!!notice && (
        <Text
          accessibilityLiveRegion="polite"
          style={[type.body, { color: colors.success }]}
        >
          {notice}
        </Text>
      )}
      <SectionHeader
        title={'Installed · ' + sources.length + ' / ' + maxSources}
      />
      {!sources.length && (
        <Text style={muted}>
          No sources installed. Preview a catalog to get started.
        </Text>
      )}
      {available && !busy && !preview && enabled.length > 0 && (
        <ActionButton
          icon="sync"
          label="Refresh all enabled"
          primary={false}
          onPress={() => refresh(enabled)}
        />
      )}
      {sources.map((source) => (
        <View key={source.url} style={card}>
          <Text
            style={[
              type.label,
              { color: source.enabled ? colors.primary : colors.muted },
            ]}
          >
            {source.url === officialUrl && source.catalog.id === officialId
              ? 'Official · '
              : ''}
            {source.enabled ? 'Enabled' : 'Disabled'} ·{' '}
            {source.catalog.games.length} cached games
          </Text>
          <SectionHeader title={source.catalog.name} />
          {!!source.refreshedAt && (
            <Text style={muted}>By {source.catalog.author}</Text>
          )}
          <Text selectable style={muted}>
            {source.url}
          </Text>
          <Text style={muted}>
            {source.refreshedAt
              ? 'Last successful update · ' +
                new Date(source.refreshedAt).toLocaleString()
              : 'Restored subscription · Refresh to load games'}
          </Text>
          {!!errors[source.url] && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[type.body, { color: colors.error }]}
            >
              {errors[source.url]}
              {source.refreshedAt ? ' Using cached catalog.' : ''}
            </Text>
          )}
          {!busy && !preview && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: space.sm,
              }}
            >
              <ActionButton
                primary={false}
                label={source.enabled ? 'Disable' : 'Enable'}
                onPress={() => toggle(source)}
              />
              {available && source.enabled && (
                <IconButton
                  icon="refresh"
                  label={'Refresh ' + source.catalog.name}
                  onPress={() => refresh([source])}
                />
              )}
              <IconButton
                icon="delete-outline"
                label={'Remove ' + source.catalog.name}
                onPress={() => remove(source)}
              />
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  )
}
