# Phase 9.2 · Android APK size

## Private builds

Run from the project root with the [Android workstation setup](android-development.md#build-and-inspect). Keep the existing private preview keystore. Do not clean prebuild, uninstall the app or bypass signature checks. Confirm the device ABI with `adb shell getprop ro.product.cpu.abilist`.

```bash
npm run android:preview
npm run android:audit
python3 scripts/apk-size.py dist/previews/browshelf-arm64-v8a.apk
```

ARM64 is the default. The following optional loop produces all five previews sequentially. Each assembly uses the same Gradle output location. Do not run builds concurrently.

```bash
(
  set -eu
  for abi in arm64-v8a armeabi-v7a x86_64 x86 universal; do
    npm run android:preview -- --abi "$abi"
    npm run android:audit -- --abi "$abi"
    python3 scripts/apk-size.py "dist/previews/browshelf-$abi.apk"
  done
)
```

The build script requests the release task with production Metro, the selected reactNativeArchitectures and the opt-in local signing property. The Expo plugin applies matching NDK ABI filters for private previews. React Native's CMake setup uses the same list. No simultaneous Gradle split mechanism is needed. The normal default architecture list stays intact for other builds. The preview retains the same package, version, schema 6, native registration, notification configuration, WebView policy and catalog transport.

Only after successful assembly and audit does the script replace the named output in dist/previews. A failed run can leave an older named file. Check the successful command output and hash. The audit checks the exact ABI set, ELF type, essential libraries, 16 KiB native ZIP alignment, pinned signing certificate, package, version, manifest, permissions, compiled network policy, all 14 covers, icon font and Hermes magic. At build time it compares embedded bytecode byte-for-byte with the release task output. For a later standalone check use `--bundle android/app/build/generated/assets/react/release/index.android.bundle` only when the matching Gradle output is still available. An APK header alone cannot establish the Metro build mode.

## Measured baseline

18 December 2026. The existing universal app-release.apk was **103,937,346 bytes (99.1224 MiB)**, SHA-256 `324bf3b99565b7423f92be04a4de361b9677eeee7a35801686596487c9727098`. This replaces the earlier Phase 9.1 audit artifact as the size baseline. The analysis script reads ZIP entry sizes and resolves the Android resource table using aapt. Values below are bytes, excluding container overhead until the final row.

| Component | Compressed / stored | Uncompressed |
| --- | ---: | ---: |
| arm64-v8a, 26 libraries | 24,784,176 | 24,784,176 |
| armeabi-v7a, 26 libraries | 17,086,252 | 17,086,252 |
| x86_64, 26 libraries | 25,408,464 | 25,408,464 |
| x86, 26 libraries | 25,957,104 | 25,957,104 |
| classes.dex | 2,897,574 | 6,410,624 |
| Embedded Hermes bytecode | 2,654,164 | 2,654,164 |
| Material Icons, one font | 172,825 | 356,840 |
| 14 local game covers | 1,806,901 | 1,806,901 |
| 236 other raster images | 343,026 | 343,026 |
| Remaining Android resources and manifest | 1,604,585 | 1,949,534 |
| Kotlin DebugProbesKt.bin metadata | 780 | 1,733 |
| Remaining entries | 168,752 | 368,038 |
| ZIP headers, alignment, signing | 1,052,743 | n/a |

Native code contributes 93,235,996 bytes, or 89.70%. The following subtotals overlap the ABI rows above. The APK stores these libraries without compression.

| Native component across four ABIs | Stored bytes | Raw bytes |
| --- | ---: | ---: |
| libreactnative.so | 26,824,264 | 26,824,264 |
| libhermesvm.so | 10,692,088 | 10,692,088 |
| libhermestooling.so | 490,608 | 490,608 |
| libexpo-* | 14,385,912 | 14,385,912 |
| Expo SQLite within libexpo-* | 6,593,268 | 6,593,268 |
| Reanimated | 7,969,908 | 7,969,908 |
| Worklets | 5,161,804 | 5,161,804 |

APK Analyzer with the matching R8 mapping attributes approximately 644,376 DEX bytes to expo.modules, including 159,715 for notifications, 38,232 for SQLite, 944 for devlauncher and 277 for devmenu. React Native's com.facebook.react accounts for 645,908 DEX bytes. These are package estimates within the single compressed DEX stream. Separate compressed package sizes cannot be isolated. The tiny development package remnants do not imply active UI. Release flags exclude launcher and menu configuration and the signed manifest audit checks exported components. Keep Hermes tooling, JNI and library-owned resources until removal is proven safe.

## Isolated ABI comparison

To measure architecture separately from assets and R8, single-ABI copies were produced from the audited universal baseline, ZIP-aligned, signed with the existing local preview identity and audited. The universal file was copied unchanged. Every retained uncompressed entry matched the baseline byte-for-byte, including DEX, resources, Hermes and native libraries. ZIP recompression, alignment and signing can affect the last few bytes of the comparison. These are separate private measurement files in dist/abi-study with SHA256SUMS. They predate the WebP and keep-rule changes. Never distribute them.

| ABI | Bytes | MiB | Reduction |
| --- | ---: | ---: | ---: |
| arm64-v8a | 34,796,139 | 33.184 | 66.52% |
| armeabi-v7a | 27,112,095 | 25.856 | 73.91% |
| x86_64 | 35,422,749 | 33.782 | 65.92% |
| x86 | 36,004,303 | 34.336 | 65.36% |
| universal | 103,937,346 | 99.122 | baseline |

Gradle denied local socket creation before project configuration in this environment for ARM64 and the universal unshrunk attempt. Repeat the source build and measure each named artifact on the workstation. No fresh Gradle artifact, R8 delta, installation, runtime or Android storage result is claimed.

## Shrinking and assets

The baseline already uses R8 9.2.14 according to mapping.txt and the generated minification property. Retain the existing optimized ProGuard preset and dependency consumer rules. Inspection of the merged configuration found JNI, React, Expo and manifest entry rules. Added targeted keeps for the custom package and three bridge modules. [Android optimization guidance](https://developer.android.com/topic/performance/app-optimization/enable-app-optimization) describes joint shrinking. Resource shrinking remains off pending device verification of dynamic Metro drawables, fonts, notification icons and reflection. Do not remove whole runtime packages or use global warning suppression.

Compare the normal and unshrunk builds of the same ABI, revision and assets. The fallback disables both minification and resource shrinking. It keeps release security and signing settings.

```bash
npm run android:preview -- --abi arm64-v8a --no-shrink
npm run android:audit -- --abi arm64-v8a --no-shrink
python3 scripts/apk-size.py dist/previews/unshrunk/browshelf-arm64-v8a.apk
```

Keep each mapping.txt with the matching minified APK before another build overwrites it. Test both builds offline on a disposable profile, then update in place. Verify persisted SQLite data, all covers and icons, WebView loading and audio, filter downloads and counters, community source refresh and reminder delivery after restart. Capture any crash before retrying the unshrunk build. Check the [release gates](release-checklist.md).

Twelve 600 × 660 RGB PNG covers became lossless WebP. Decoding and comparing all RGB bytes confirmed equality. Source sizes dropped from 1,761,838 to 1,078,134 bytes (683,704 saved, 38.81%). The two existing JPEGs are unchanged. All 14 asset hashes were found in the new production export. Android crunching changed the earlier PNG sizes, so the source saving cannot be subtracted directly from the APK. All covers are referenced. No additional unused app-owned artwork or font was confirmed. The single icon font costs only 172,825 compressed bytes. Subsetting risks breaking dynamically selected glyphs. No new tool dependency or remote artwork is required.

## Dependency exposure

The workstation reported 22 moderate findings and no high or critical findings. Both npm audit and npm audit --omit=dev failed registry DNS resolution here. Exact findings and the production-only advisory count remain unverified.

- npm explain and npm ls found Jest coverage and transform paths through babel-plugin-istanbul, test-exclude, glob 7.2.3 and minimatch 3.1.5. Other tooling paths include glob 10.5.0 with minimatch 9.0.9 and glob 13.0.7 with minimatch 10.2.6. ESLint also uses minimatch 3.1.5.
- npm ls --omit=dev glob minimatch --all found Expo 58.1.3 → @expo/fingerprint 0.22.0 → minimatch 10.2.6 and no glob. This is the dependency tree, not an audit result. The baseline release and new production Metro maps each contained 1,334 sources and neither had paths for glob, minimatch, fingerprint, Jest, test-exclude, Expo dev menu or dev launcher. No evidence of those JS packages in gameplay was found.
- [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) affects minimatch 7 through versions below 11.0.1 under specific pattern processing options. Installed 9.0.9 and 10.2.6 match that range. Both inspected modern glob implementations set optimizationLevel to 2. Expo fingerprint declares ^10.2.6 and Jest's glob 10 requests ^9.0.4. Forcing 11 across these ranges is incompatible. This advisory alone cannot explain every workstation finding. [The separate glob CLI advisory](https://github.com/advisories/GHSA-5j98-mcp5-4vw2) concerns a specific shell option and version range.
- Use trusted build configuration, fixed CI patterns, isolated unprivileged runners and the lockfile. Avoid feeding external patterns into build tools. Review SDK 58-compatible parent updates and matching Jest/Expo presets once the registry is reachable. Re-run tests and inspect the new production source map after upgrades. No forced fixes, overrides, SDK downgrade or lockfile change.

```bash
npm explain glob
npm explain minimatch
npm ls glob minimatch --all
npm ls glob minimatch --omit=dev --all
npm audit
npm audit --omit=dev
npm audit fix --dry-run --ignore-scripts
```
