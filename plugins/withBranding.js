const { withAndroidStyles, withDangerousMod } = require('expo/config-plugins')
const { mkdir, writeFile } = require('node:fs/promises')
const path = require('node:path')
const symbol = require('./symbol')
const { letters, colors } = require('./lettering')
const ns = 'xmlns:android="http://schemas.android.com/apk/res/android"'
const theme = 'Theme.App.SplashScreen'

// Aapt compiles the same glyph curves used in the GitHub and launcher artwork.
const vector = (
  size,
  viewport,
  paths,
) => `<vector ${ns} android:width="${size[0]}dp" android:height="${size[1]}dp"
 android:viewportWidth="${viewport[0]}" android:viewportHeight="${viewport[1]}">
${paths
  .map(
    ([
      x,
      y,
      d,
      color,
    ]) => `  <group android:translateX="${x}" android:translateY="${y}">
    <path android:fillColor="${color}" android:fillType="evenOdd" android:pathData="${d}"/>
  </group>`,
  )
  .join('\n')}
</vector>`

module.exports = function withBranding(config) {
  config = withAndroidStyles(config, (mod) => {
    const splash = mod.modResults.resources.style.find(
      (s) => s.$.name === theme,
    )
    if (!splash) throw Error('Missing Android launch theme')
    splash.item = splash.item.filter(
      (i) => i.$.name !== 'android:windowBackground',
    )
    splash.item.push({
      $: { name: 'android:windowBackground' },
      _: '@drawable/browshelf_launch',
    })
    return mod
  })
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const root = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/res',
      )
      async function xml(folder, name, body) {
        const dir = path.join(root, folder)
        await mkdir(dir, { recursive: true })
        await writeFile(path.join(dir, name + '.xml'), body + '\n')
      }
      for (const [mode, [base, brow, shelf]] of Object.entries(colors)) {
        await xml(
          mode === 'dark' ? 'values-night' : 'values',
          'browshelf_colors',
          `<resources>
  <color name="bs_background">${base}</color>
  <color name="bs_brow">${brow}</color>
  <color name="bs_shelf">${shelf}</color>
</resources>`,
        )
      }
      await xml(
        'drawable',
        'browshelf_wordmark',
        vector(
          [220, 44],
          [720, 144],
          letters.map(([x, d], i) => [
            x + 12,
            14,
            d,
            i < 4 ? '@color/bs_brow' : '@color/bs_shelf',
          ]),
        ),
      )
      await xml(
        'drawable',
        'browshelf_launch',
        `<layer-list ${ns}>
  <item android:drawable="@color/bs_background"/>
  <item android:gravity="center" android:width="220dp" android:height="44dp" android:drawable="@drawable/browshelf_wordmark"/>
</layer-list>`,
      )
      // Retain the Android resource ID used by the APK audit.
      for (const [folder, index] of [
        ['drawable', 1],
        ['drawable-night', 2],
      ]) {
        await xml(
          folder,
          'browshelf_monogram',
          vector(
            [288, 288],
            [432, 432],
            symbol.map((layer) => [-32.5, -34.5, layer[0], layer[index]]),
          ),
        )
      }
      await xml(
        'values-v31',
        'browshelf_splash',
        `<resources>
  <style name="${theme}" parent="AppTheme">
    <item name="android:windowBackground">@color/bs_background</item>
    <item name="android:windowSplashScreenBackground">@color/bs_background</item>
    <item name="android:windowSplashScreenAnimatedIcon">@drawable/browshelf_monogram</item>
  </style>
</resources>`,
      )
      return mod
    },
  ])
}
