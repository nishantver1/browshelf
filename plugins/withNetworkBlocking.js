const { withMainApplication, withDangerousMod } = require('expo/config-plugins')
const { copyFile, mkdir, writeFile } = require('node:fs/promises')
const path = require('node:path')

module.exports = function withNetworkBlocking(config) {
  if (require('react-native-webview/package.json').version !== '14.0.1')
    throw new Error(
      'Review WebView manager and client hooks before upgrading BrowShelf.',
    )
  config = withMainApplication(config, (mod) => {
    const anchor = 'PackageList(this).packages.apply {'
    const insertion = `
          // BrowShelf WebView 14.0.1
          val index = indexOfFirst { it is com.reactnativecommunity.webview.RNCWebViewPackage }
          check(index >= 0) { "WebView package missing from autolinking" }
          set(index, com.browshelf.app.blocking.BlockingPackage())`
    const file = mod.modResults
    if (file.language !== 'kt' || !file.contents.includes(anchor))
      throw new Error(
        'Review the Expo MainApplication package list for BrowShelf.',
      )
    if (!file.contents.includes(insertion))
      file.contents = file.contents.replace(anchor, anchor + insertion)
    return mod
  })
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const dest = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/java/com/browshelf/app/blocking',
      )
      await mkdir(dest, { recursive: true })
      const licenses = path.join(dest, '../licenses')
      const assets = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/assets',
      )
      await mkdir(licenses, { recursive: true })
      await mkdir(assets, { recursive: true })
      await copyFile(
        path.join(
          mod.modRequest.projectRoot,
          'native/licenses/LicenseModule.kt',
        ),
        path.join(licenses, 'LicenseModule.kt'),
      )
      await writeFile(
        path.join(assets, 'third-party-licenses.txt'),
        require('./notices')(),
      )
      const catalogs = path.join(dest, '../catalogs')
      await mkdir(catalogs, { recursive: true })
      for (const file of ['CatalogModule.kt', 'AddressPolicy.kt'])
        await copyFile(
          path.join(mod.modRequest.projectRoot, 'native/catalogs', file),
          path.join(catalogs, file),
        )
      for (const file of [
        'BlockingPackage.kt',
        'NetworkPolicy.kt',
        'FilterRules.kt',
        'FilterModule.kt',
        'FilterStore.kt',
        'BlockCounters.kt',
      ])
        await copyFile(
          path.join(mod.modRequest.projectRoot, 'native/blocking', file),
          path.join(dest, file),
        )
      return mod
    },
  ])
}
