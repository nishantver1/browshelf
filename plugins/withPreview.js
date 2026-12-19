const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins')
const { mkdir, copyFile } = require('node:fs/promises')
const path = require('node:path')

// Keep this local signing identity opt-in. Never sign distribution builds with it.
module.exports = function withPreview(config) {
  config = withAppBuildGradle(config, (mod) => {
    const file = mod.modResults
    const preview = `debuggable false
            if (project.findProperty('browshelfLocalPreview') == 'true') {
                signingConfig signingConfigs.debug
            }`
    if (!file.contents.includes(preview)) {
      const target =
        /(\brelease\s*\{\s*(?:\/\/[^\n]*\n\s*)*)signingConfig signingConfigs\.debug/
      if (file.language !== 'groovy' || !target.test(file.contents))
        throw Error(
          'Review Android release signing before preparing the preview.',
        )
      file.contents = file.contents.replace(target, '$1' + preview)
    }
    // RN reads the same property when configuring CMake. Do not enable
    // Gradle splits alongside the New Architecture plugin's NDK filters.
    const marker = '// BrowShelf release ABI selection'
    // Upgrade projects prepared before production signing was introduced.
    file.contents = file.contents.replace(
      /\/\/ BrowShelf preview ABI selection\s+if \(project\.findProperty\('browshelfLocalPreview'\) == 'true'\) \{/,
      marker +
        "\n        if (project.findProperty('browshelfLocalPreview') == 'true' || project.findProperty('browshelfProduction') == 'true') {",
    )
    if (!file.contents.includes(marker)) {
      const anchor = /defaultConfig\s*\{/
      if (!anchor.test(file.contents))
        throw Error('Missing Android defaultConfig')
      file.contents = file.contents.replace(
        anchor,
        `$&
        ${marker}
        if (project.findProperty('browshelfLocalPreview') == 'true' || project.findProperty('browshelfProduction') == 'true') {
            def targets = project.property('reactNativeArchitectures').toString().split(',').toList()
            if (!targets || !targets.every { it in ['arm64-v8a','armeabi-v7a','x86','x86_64'] }) {
                throw new GradleException("Invalid preview ABI")
            }
            ndk { abiFilters.addAll(targets) }
        }`,
      )
    }
    const rules = "proguardFile 'src/release/browshelf-preview.pro'"
    if (!file.contents.includes(rules))
      file.contents = file.contents.replace(
        preview,
        preview + '\n            ' + rules,
      )
    const guard = `if (project.findProperty('browshelfProduction') == 'true') {
                if (project.findProperty('browshelfLocalPreview') != 'false' || signingConfig != null) {
                    throw new GradleException("Production assembly must be unsigned")
                }
            }`
    if (!file.contents.includes(guard))
      file.contents = file.contents.replace(
        rules,
        rules + '\n            ' + guard,
      )
    return mod
  })
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const dest = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/release',
      )
      await mkdir(dest, { recursive: true })
      await copyFile(
        path.join(
          mod.modRequest.projectRoot,
          'native/preview/browshelf-preview.pro',
        ),
        path.join(dest, 'browshelf-preview.pro'),
      )
      await copyFile(
        path.join(
          mod.modRequest.projectRoot,
          'native/preview/AndroidManifest.xml',
        ),
        path.join(dest, 'AndroidManifest.xml'),
      )
      return mod
    },
  ])
}
