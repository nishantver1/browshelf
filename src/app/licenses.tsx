import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  BackHandler,
  FlatList,
  NativeModules,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { IconButton } from '../components/Controls'
import { useTheme } from '../theme/ThemeProvider'
import { radius, space, type } from '../theme/tokens'
import { splitNotices, type Notice } from '../features/settings/notices'

export default function LicenseScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const [items, setItems] = useState<Notice[]>([])
  const [selected, select] = useState<Notice>()
  const [query, setQuery] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = splitNotices(await NativeModules.BrowShelfLicenses.read())
        if (active) setItems(data)
      } catch {
        if (active) setError(true)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    if (!selected) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      select(undefined)
      return true
    })
    return () => back.remove()
  }, [selected])
  const term = query.trim().toLowerCase()
  const matches = items.filter(
    (item) =>
      item.heading.toLowerCase().includes(term) ||
      item.paragraphs.some((part) => part.toLowerCase().includes(term)),
  )
  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: colors.background,
        paddingHorizontal: space.lg,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          paddingVertical: space.sm,
        }}
      >
        <IconButton
          icon="arrow-back"
          label={selected ? 'All licenses' : 'Back to settings'}
          onPress={() => (selected ? select(undefined) : router.back())}
        />
        <Text
          accessibilityRole="header"
          style={[type.heading, { color: colors.text, flex: 1 }]}
        >
          Third-party licenses
        </Text>
      </View>
      {selected ? (
        <FlatList
          key="body"
          data={selected.paragraphs}
          keyExtractor={(_, index) => String(index)}
          ListHeaderComponent={
            <Text
              selectable
              style={[
                type.title,
                { color: colors.primary, marginBottom: space.lg },
              ]}
            >
              {selected.heading}
            </Text>
          }
          renderItem={({ item }) => (
            <Text
              selectable
              style={[
                type.body,
                { color: colors.text, marginBottom: space.md },
              ]}
            >
              {item}
            </Text>
          )}
        />
      ) : (
        <>
          <TextInput
            accessibilityLabel="Search licenses and notices"
            placeholder="Search by library or license"
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              type.body,
              {
                color: colors.text,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: radius.sm,
                padding: space.md,
                marginBottom: space.md,
              },
            ]}
          />
          <FlatList
            key="index"
            keyboardShouldPersistTaps="handled"
            data={matches}
            keyExtractor={(item) => String(item.id)}
            ListEmptyComponent={
              <Text
                accessibilityLiveRegion="polite"
                style={[type.body, { color: colors.text }]}
              >
                {error
                  ? 'Offline notices unavailable. Use the license file distributed with the APK.'
                  : items.length
                    ? 'No matching licenses.'
                    : 'Loading offline notices…'}
              </Text>
            }
            renderItem={({ item }) => (
              <Text
                accessibilityRole="button"
                onPress={() => select(item)}
                style={[
                  type.body,
                  {
                    paddingVertical: space.lg,
                    color: colors.primary,
                    borderBottomWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                {item.heading}
              </Text>
            )}
          />
        </>
      )}
    </SafeAreaView>
  )
}
