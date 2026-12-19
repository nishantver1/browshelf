const { mkdir, writeFile, copyFile } = require('node:fs/promises')
const { isIPv4 } = require('node:net')
const path = require('node:path')
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
  withGradleProperties,
} = require('expo/config-plugins')

function debugDomains(lan) {
  const hosts = ['localhost', '127.0.0.1', '10.0.2.2']
  if (lan) {
    if (
      !isIPv4(lan) ||
      !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(lan)
    ) {
      throw new Error(
        'BROWSHELF_METRO_HOST must be a private IPv4 address without a port.',
      )
    }
    if (!hosts.includes(lan)) hosts.push(lan)
  }
  return hosts
}

function networkPolicy(domains) {
  const exceptions = domains.length
    ? `
  <domain-config cleartextTrafficPermitted="true">
    ${domains.map((host) => `<domain includeSubdomains="false">${host}</domain>`).join('\n    ')}
  </domain-config>`
    : ''
  return `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />${exceptions}
</network-security-config>
`
}

module.exports = function withAndroidSecurity(config) {
  config = withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
      mod.modResults,
    )
    // expo-notifications links messaging classes even for local-only apps.
    // Keep Expo's alarm receiver and forwarder, strip remote entry points.
    for (const [tag, name] of [
      [
        'service',
        'expo.modules.notifications.service.ExpoFirebaseMessagingService',
      ],
      ['service', 'com.google.firebase.messaging.FirebaseMessagingService'],
      ['receiver', 'com.google.firebase.iid.FirebaseInstanceIdReceiver'],
      ['provider', 'com.google.firebase.provider.FirebaseInitProvider'],
    ]) {
      const nodes = (application[tag] ??= [])
      if (!nodes.some((node) => node.$['android:name'] === name))
        nodes.push({ $: { 'android:name': name, 'tools:node': 'remove' } })
    }
    const icon = 'expo.modules.notifications.default_notification_icon'
    const metadata = (application['meta-data'] ??= [])
    if (!metadata.some((node) => node.$['android:name'] === icon))
      metadata.push({
        $: {
          'android:name': icon,
          'android:resource': '@drawable/ic_reminder',
        },
      })
    application.$['android:usesCleartextTraffic'] = 'false'
    application.$['android:networkSecurityConfig'] =
      '@xml/browshelf_network_security'
    return mod
  })
  config = withGradleProperties(config, (mod) => {
    const key = 'EX_DEV_CLIENT_NETWORK_INSPECTOR'
    mod.modResults = mod.modResults.filter(
      (item) => item.type !== 'property' || item.key !== key,
    )
    mod.modResults.push({ type: 'property', key, value: 'false' })
    return mod
  })
  // Write only our own resources. Android source-set precedence selects the
  // variant policy even when the Expo debug manifest allows cleartext.
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      for (const [file, folder] of [
        ['ic_reminder.xml', 'res/drawable'],
        ['ClockModule.kt', 'java/com/browshelf/app/reminders'],
      ]) {
        const dest = path.join(
          mod.modRequest.platformProjectRoot,
          'app/src/main',
          folder,
        )
        await mkdir(dest, { recursive: true })
        await copyFile(
          path.join(mod.modRequest.projectRoot, 'native/reminders', file),
          path.join(dest, file),
        )
      }
      const hosts = debugDomains(process.env.BROWSHELF_METRO_HOST)
      for (const variant of ['main', 'debug', 'debugOptimized']) {
        const dir = path.join(
          mod.modRequest.platformProjectRoot,
          'app',
          'src',
          variant,
          'res',
          'xml',
        )
        await mkdir(dir, { recursive: true })
        await writeFile(
          path.join(dir, 'browshelf_network_security.xml'),
          networkPolicy(variant === 'main' ? [] : hosts),
        )
      }
      return mod
    },
  ])
}
