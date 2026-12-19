// Check the generated source manifests and resources, before Gradle merging.
const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const { XML } = require('expo/config-plugins')
const { expo } = require('../app.json')

async function checkAndroid() {
  const root = 'android/app/src'
  assert.equal(
    await readFile(root + '/main/assets/third-party-licenses.txt', 'utf8'),
    require('../plugins/notices')(),
  )
  const { manifest } = await XML.readXMLAsync({
    path: root + '/main/AndroidManifest.xml',
  })
  const application = manifest.application[0]
  assert.equal(application.$['android:usesCleartextTraffic'], 'false')
  assert.equal(
    application.$['android:networkSecurityConfig'],
    '@xml/browshelf_network_security',
  )
  assert.equal(application.$['android:allowBackup'], 'false')
  assert.equal(application.$['android:icon'], '@mipmap/ic_launcher')
  assert.equal(application.$['android:roundIcon'], '@mipmap/ic_launcher_round')
  const res = root + '/main/res/'
  for (const name of ['ic_launcher', 'ic_launcher_round']) {
    const icon = await readFile(
      res + 'mipmap-anydpi-v26/' + name + '.xml',
      'utf8',
    )
    for (const layer of [
      '@color/iconBackground',
      '@mipmap/ic_launcher_foreground',
      '@mipmap/ic_launcher_monochrome',
    ])
      assert.ok(icon.includes(layer), layer)
  }
  assert.match(
    await readFile(res + 'values/colors.xml', 'utf8'),
    /name="iconBackground">#FFFFFF</i,
  )
  assert.match(
    await readFile(res + 'values/styles.xml', 'utf8'),
    /android:windowBackground">@drawable\/browshelf_launch</,
  )
  assert.match(
    await readFile(res + 'values-v31/browshelf_splash.xml', 'utf8'),
    /android:windowSplashScreenAnimatedIcon">@drawable\/browshelf_monogram</,
  )
  const symbol = require('../plugins/symbol')
  for (const [dir, color] of [
    ['drawable', 1],
    ['drawable-night', 2],
  ]) {
    const { vector } = await XML.readXMLAsync({
      path: res + dir + '/browshelf_monogram.xml',
    })
    assert.equal(vector.$['android:viewportWidth'], '432')
    assert.equal(vector.$['android:viewportHeight'], '432')
    assert.deepEqual(
      vector.group.map((group) => {
        assert.equal(group.$['android:translateX'], '-32.5')
        assert.equal(group.$['android:translateY'], '-34.5')
        const attrs = group.path[0].$
        assert.equal(attrs['android:fillType'], 'evenOdd')
        return [attrs['android:pathData'], attrs['android:fillColor']]
      }),
      symbol.map((layer) => [layer[0], layer[color]]),
    )
  }
  const { resources } = await XML.readXMLAsync({
    path: res + 'values/strings.xml',
  })
  assert.equal(
    resources.string.find((item) => item.$.name === 'app_name')._,
    expo.name,
  )
  const permissions = manifest['uses-permission'].map((item) => item.$)
  for (const permission of expo.android.blockedPermissions) {
    const matches = permissions.filter(
      (item) => item['android:name'] === permission,
    )
    assert.ok(
      matches.length &&
        matches.every((item) => item['tools:node'] === 'remove'),
      permission,
    )
  }
  const schemes = application.activity
    .flatMap((activity) => activity['intent-filter'] ?? [])
    .flatMap((filter) => filter.data ?? [])
    .map((data) => data.$['android:scheme'])
  assert.ok(schemes.includes('browshelf'))
  const source = root + '/main/java/com/browshelf/app/'
  for (const file of ['CatalogModule.kt', 'AddressPolicy.kt'])
    assert.equal(
      await readFile(source + 'catalogs/' + file, 'utf8'),
      await readFile('native/catalogs/' + file, 'utf8'),
    )
  const applicationCode = await readFile(source + 'MainApplication.kt', 'utf8')
  assert.equal(applicationCode.split('blocking.BlockingPackage()').length, 2)
  for (const file of [
    'BlockingPackage.kt',
    'NetworkPolicy.kt',
    'FilterRules.kt',
    'FilterModule.kt',
    'FilterStore.kt',
    'BlockCounters.kt',
  ]) {
    assert.equal(
      await readFile(source + 'blocking/' + file, 'utf8'),
      await readFile('native/blocking/' + file, 'utf8'),
    )
  }
  const gradle = await readFile('android/app/build.gradle', 'utf8')
  assert.match(gradle, /applicationId\s+['"]com\.browshelf\.app['"]/)
  const lock = require('../package-lock.json')
  assert.equal(expo.name, 'BrowShelf')
  assert.equal(expo.android.package, 'com.browshelf.app')
  assert.match(expo.version, /^\d+\.\d+\.\d+$/)
  assert.ok(
    Number.isSafeInteger(expo.android.versionCode) &&
      expo.android.versionCode > 0,
  )
  for (const meta of [require('../package.json'), lock, lock.packages['']])
    assert.equal(meta.version, expo.version)
  assert.equal(
    gradle.match(/^\s*versionCode\s+(\d+)\s*$/m)?.[1],
    String(expo.android.versionCode),
  )
  assert.equal(
    gradle.match(/^\s*versionName\s+["']([^"']+)["']\s*$/m)?.[1],
    expo.version,
  )
  assert.ok(gradle.includes('Production assembly must be unsigned'))
  assert.ok(
    gradle.includes("project.findProperty('browshelfProduction') == 'true'"),
  )
  assert.match(gradle, /bundleCommand = "export:embed"/)
  assert.match(
    gradle,
    /debuggable false\s+if \(project.findProperty\('browshelfLocalPreview'\) == 'true'\) \{\s+signingConfig signingConfigs.debug/,
  )
  assert.equal(
    await readFile(root + '/release/AndroidManifest.xml', 'utf8'),
    await readFile('native/preview/AndroidManifest.xml', 'utf8'),
  )
  assert.equal(
    await readFile(source + 'reminders/ClockModule.kt', 'utf8'),
    await readFile('native/reminders/ClockModule.kt', 'utf8'),
  )
  assert.equal(
    await readFile(root + '/main/res/drawable/ic_reminder.xml', 'utf8'),
    await readFile('native/reminders/ic_reminder.xml', 'utf8'),
  )
  assert.equal(gradle.split('// BrowShelf release ABI selection').length, 2)
  assert.ok(gradle.includes("project.property('reactNativeArchitectures')"))
  assert.ok(gradle.includes('ndk { abiFilters.addAll(targets) }'))
  assert.ok(gradle.includes("proguardFile 'src/release/browshelf-preview.pro'"))
  assert.equal(
    await readFile(root + '/release/browshelf-preview.pro', 'utf8'),
    await readFile('native/preview/browshelf-preview.pro', 'utf8'),
  )
  const properties = await readFile('android/gradle.properties', 'utf8')
  assert.deepEqual(properties.match(/^EX_DEV_CLIENT_NETWORK_INSPECTOR=.*$/gm), [
    'EX_DEV_CLIENT_NETWORK_INSPECTOR=false',
  ])
  for (const variant of ['main', 'debug', 'debugOptimized']) {
    const policy = (
      await XML.readXMLAsync({
        path: root + '/' + variant + '/res/xml/browshelf_network_security.xml',
      })
    )['network-security-config']
    assert.equal(policy['base-config'][0].$.cleartextTrafficPermitted, 'false')
    const rules = policy['domain-config'] ?? []
    assert.equal(rules.length, variant === 'main' ? 0 : 1)
    if (variant === 'main') continue
    assert.equal(rules[0].$.cleartextTrafficPermitted, 'true')
    const hosts = new Set(['localhost', '127.0.0.1', '10.0.2.2'])
    if (process.env.BROWSHELF_METRO_HOST)
      hosts.add(process.env.BROWSHELF_METRO_HOST)
    assert.deepEqual(
      rules[0].domain.map((item) => item._),
      [...hosts],
    )
    assert.ok(
      rules[0].domain.every((item) => item.$.includeSubdomains === 'false'),
    )
  }
  console.log(
    'Android source configuration passed. Check merged APK permissions after compilation.',
  )
}
checkAndroid().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
