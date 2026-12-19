import { CommunityLinks } from '../community/CommunityLinks'
import { router } from 'expo-router'
import { BlockingSettings } from '../blocking/BlockingSettings'
import Constants from 'expo-constants'
import type { PropsWithChildren } from 'react'
import { Image, StyleSheet, View } from 'react-native'

import { CategoryChip, ActionButton } from '../../components/Controls'
import { ScreenHeader, SectionHeader } from '../../components/Headings'
import { Screen } from '../../components/Screen'
import { useTheme } from '../../theme/ThemeProvider'
import { radius, space } from '../../theme/tokens'
import { useLibrary } from '../library/LibraryProvider'
import { SettingsRow } from './SettingsRow'

function SettingsSection({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  const { colors } = useTheme()
  return (
    <View style={styles.section}>
      <SectionHeader title={title} />
      <View
        style={[
          styles.panel,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {children}
      </View>
    </View>
  )
}

export function SettingsScreen() {
  const { dark, mode, setMode } = useTheme()
  const { layout, setLayout } = useLibrary()

  return (
    <Screen>
      <ScreenHeader title="Settings" />
      <SettingsSection title="Appearance">
        <SettingsRow icon="palette" title="Theme">
          {(['system', 'light', 'dark'] as const).map((value) => (
            <CategoryChip
              key={value}
              label={value[0].toUpperCase() + value.slice(1)}
              selected={mode === value}
              onPress={() => setMode(value)}
            />
          ))}
        </SettingsRow>
        <SettingsRow icon="view-quilt" title="Library layout">
          <CategoryChip
            label="Grid"
            selected={layout === 'grid'}
            onPress={() => setLayout('grid')}
          />
          <CategoryChip
            label="List"
            selected={layout === 'list'}
            onPress={() => setLayout('list')}
          />
        </SettingsRow>
      </SettingsSection>
      <SettingsSection title="Game player">
        <SettingsRow
          icon="sports-esports"
          title="Player preferences"
          description="Open a saved game and choose More options to set fullscreen and browser mode for the next launch."
        />
      </SettingsSection>
      <SettingsSection title="Content blocking">
        <BlockingSettings />
      </SettingsSection>
      <SettingsSection title="Reminders">
        <ActionButton
          label="Manage reminders"
          icon="notifications-none"
          onPress={() => router.push('/reminders')}
        />
      </SettingsSection>
      <SettingsSection title="Community">
        <CommunityLinks />
      </SettingsSection>
      <SettingsSection title="Data and storage">
        <SettingsRow
          icon="privacy-tip"
          title="Privacy"
          description="Your Library, reminders and preferences stay on this device. Games and catalog providers receive requests when you use them. Websites may use cookies, ads or analytics. Review GitHub drafts before sharing."
        />
      </SettingsSection>
      <SettingsSection title="About">
        <SettingsRow
          icon="info-outline"
          title={
            <Image
              accessible
              accessibilityRole="image"
              accessibilityLabel="BrowShelf"
              source={
                dark
                  ? require('../../../assets/branding/inline-dark.png')
                  : require('../../../assets/branding/inline-light.png')
              }
              resizeMode="contain"
              style={{ width: '100%', maxWidth: 150, aspectRatio: 5 }}
            />
          }
          description={`Version ${Constants.expoConfig?.version ?? 'unavailable'} · Open-source, local-first browser game launcher. MIT license.`}
        />
        <ActionButton
          label="Third-party licenses"
          icon="description"
          primary={false}
          onPress={() => router.push('/licenses')}
        />
      </SettingsSection>
    </Screen>
  )
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  panel: { borderWidth: 1, borderRadius: radius.md },
})
