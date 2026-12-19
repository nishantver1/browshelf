# BrowShelf release checklist

## Revised v0.1.0 · publication hold

- [x] Retain SDK 58 and [accept the scoped build-tool risk](security-audit.md). Reopen if production exposure changes.
- [x] Replace both legacy JPEGs with reproducible [original drawings](distribution-review.md). Restore the integrated player for all bundled and community entries with optional browser recovery.
- [x] Add the offline license screen, native attribution supplements, companion file generation and equality checks for distribution.
- [ ] Verify rights to the remaining covers, supplied logo reference and any provider-specific linking conditions. Resolve [native and SDK questions](../THIRD_PARTY_NOTICES.md) for the new binary.
- [ ] Use a neutral build environment to avoid exposing the previous workstation identifier. Build a fresh production APK with the existing signing identity. Verify the license companion, checksum, signature, packaged covers, native graph, local paths and Hermes maps. Replace the release notes checksum placeholder. Never distribute the superseded APK.
- [ ] Complete the [Android player and airplane-mode tests](distribution-review.md#release-evidence-still-required) and remaining device checks below.

### Local evidence for the revised source

On 19 December 2026, 236 Jest tests across 24 suites, 11 release tests, two cleanup tests, five catalog tests, JVM policy and concurrency checks, TypeScript, ESLint, formatting, Expo prebuild and branding checks passed. The maintained Android Kotlin sources compiled separately against cached dependencies. The production-mode Expo export included both replacement JPEGs and the license route. The mandatory browser policy has been removed. The prebuilt offline document and generated ARM64 notice companion were identical.

The previous production APK passed signature, checksum and binary checks but failed the distribution audit because its offline asset was missing. Its original starter artwork is obsolete. The older development preview passed its own audit. Neither APK represents this source revision. Gradle's file-lock socket and ADB's listener were denied locally. No replacement APK was assembled, signed, installed or launched. Online npm audits failed at registry DNS resolution. The accepted counts come from the earlier developer reports. No new live secret was identified in the proposed source set.

## Phase 10.1C · v0.1.0 public release preparation

The developer reported testing the earlier ARM64 candidate. Results below apply to that artifact only. The [release notes](releases/v0.1.0.md) now await the replacement checksum. Specific device, offline, accessibility and performance results still need recording. The older Phase 9.1 assessment below is historical.

### Evidence and remaining decisions

- [x] Confirm package, minimum API 24, target API 36, version 0.1.0 (code 2), ARM64, expected certificate, permissions and SHA-256 sidecar against the existing APK. All 20 launcher WebPs matched the generated resources.
- [x] Review the initial public source set. At preparation time Git had no index entries, objects, history or remote. Generated Android files, the debug keystore, dependencies, local caches and dist outputs are ignored. The largest eligible asset is the approved logo reference. The production keystore is outside the repository.
- [ ] Before the first commit, review the final staged names and diff, including hidden files. Run a fresh secret scan. Confirm author identity and email choices. Do not force-add ignored files. Confirm an independent signing fingerprint and offline key backup with the maintainer.
- [ ] Capture [real Android screenshots](screenshots/README.md) and complete the applicable device checks below with disposable data. Verify both themes and test production installation separately from private builds.
- [ ] When the public repository is authorized, confirm its URL, add the direct Releases link, enable private vulnerability reporting, verify the contact route and run GitHub Actions on a clean checkout. Review workflow pins and ensure no production signing credentials are available to CI.
- [ ] Recheck the final artifact with `npm run android:release:audit` and `sha256sum -c` in the checksum directory. Update notes for any changed bytes. Use only the versioned production APK, matching checksum and required notices. Exclude private previews and ABI studies. Publication requires separate approval.

## Historical Phase 9.1 assessment

**Decision on 18 December 2026 — Hold public distribution.** No emulator or physical-device run was completed for this revision. Record artifact hash, build type, device model, Android version, WebView provider, network, theme and font scale for each run. Use a clean test profile with disposable games. Never clear an existing user's storage.

### Priority and exit criteria

| Priority | Finding | Decision |
| --- | --- | --- |
| Critical | No confirmed critical issue. Any data loss, credential leak, privileged bridge or TLS bypass found in testing requires a stop. | Block if observed |
| High | No fresh Gradle release APK. Socket creation was denied. The existing APK predates this work. | Block until rebuild, binary inspection and runtime verification |
| High | The private preview has a development certificate. Alpha 0.1.0 (code 2) has no verified production APK yet. | Block until versioned distribution candidate and approved signing are verified |
| High | npm advisory service unreachable. Current npm and Gradle dependency review incomplete. | Block until advisories and release secrets are reviewed |
| High | Physical-device launch, upgrade, permission boundaries, intent handling, accessibility and reliability remain unverified. | Block until the core matrix passes |
| Medium | TimeGuessr HTTP 503 and anime music playback remain unconfirmed in Android WebView. | Site-specific limitations if isolated. Document or defer affected destinations. Escalate widespread failures. |
| Medium | Large shelves still mount all cards. Live-list memory and idle battery cost are unknown. | Measure before sign-off. Block on reproducible freezes, crashes or excessive background work. |
| Low | Third-party layouts, account prompts, OEM delivery timing and unsupported filter syntax vary. | Document limitations |

### Local checks and private preview

Confirm ARM64 support with `adb shell getprop ro.product.cpu.abilist` or select another [preview ABI](apk-size.md) consistently for build, audit and installation. Test the fallback on the same ABI before enabling additional shrinking.

Use the [configured Android workstation](android-development.md). Keep the current signing configuration. Commands below do not publish anything.

```bash
cd ~/Projects/browshelf
npm run typecheck && npm run lint && npm run format:check && npm test
bash scripts/test-network.sh --benchmark
npx expo install --check
npm audit
(cd ../browshelf-catalog && npm test && cmp catalog.json ../browshelf/fixtures/catalogs/official.json)
(cd ../browshelf-catalog && npm audit)
(cd android && ./gradlew :app:dependencies --configuration releaseRuntimeClasspath)
NODE_ENV=production npx expo export --platform android --output-dir "$(mktemp -d)/android"
npm run android:preview && npm run android:audit
```

Review advisories manually and compare native dependencies to current advisories. Never auto-force fixes. Stop if the build fails. An old APK can still pass the audit. Preview audit pins the development certificate. For distribution, follow the [production signing guide](release-signing.md), run `npm run android:release:test`, build with `npm run android:release` and verify with `npm run android:release:audit`. Record the pinned certificate and APK hashes independently. Test production on a separate clean device. The preview installation commands below apply only to the private preview.

```bash
pkg=com.browshelf.app
apk=dist/previews/browshelf-arm64-v8a.apk
adb devices -l
adb shell getprop ro.build.version.sdk
adb shell dumpsys webviewupdate
sha256sum "$apk"
"$ANDROID_HOME/build-tools/37.0.0/apksigner" verify --print-certs "$apk"
"$ANDROID_HOME/cmdline-tools/latest/bin/apkanalyzer" manifest print "$apk"
```

Inspect exported components, permissions and dev components against [the security review](security-audit.md). For an in-place private test with an existing installation, compare the installed base first. If the comparison fails, stop. Do not uninstall or downgrade.

```bash
base=$(adb shell pm path "$pkg" | tr -d '\r' | sed -n 's/^package://p' | head -1)
installed=$(mktemp -d)/base.apk
adb pull "$base" "$installed" && python3 scripts/audit-preview.py "$installed" && adb install -r "$apk"
adb shell dumpsys package "$pkg" | grep -E 'permission|versionCode|versionName|DEBUGGABLE'
```

For a fresh disposable profile use `adb install "$apk"`. Test the lowest supported API from the merged manifest on an emulator, a compact physical phone and a recent physical Android version. Report each separately.

### Device measurements

Use a test device with no unsaved work. Stop Metro. Take five cold samples, record median and range of TotalTime and visually time first usable Library. Repeat warm launches without force-stop. Force-stop suppresses scheduling until relaunch, so do this before reminder tests.

```bash
for i in 1 2 3 4 5; do
  adb shell am force-stop "$pkg"
  adb shell am start -W -n "$pkg/.MainActivity"
done
adb shell dumpsys meminfo "$pkg"
adb shell dumpsys gfxinfo "$pkg" reset
# Scroll, search, select, change layout and open a game for one minute.
adb shell dumpsys gfxinfo "$pkg" framestats
adb shell dumpsys meminfo "$pkg"
adb shell ps -A | grep -E 'browshelf|sandboxed_process'
adb shell dumpsys batterystats "$pkg"
adb shell dumpsys jobscheduler | grep -F "$pkg"
adb shell dumpsys alarm | grep -F "$pkg"
```

- [ ] Repeat at 50, 200 and 500 disposable saves. Compare janky frames, PSS and heap with lists off, EasyList only and both subscriptions active. Record list versions, counts and memory after compilation. Include separate renderer processes where identifiable.
- [ ] Open and close a game ten times. Check for stuck sound, lingering loading indicators and rising memory after settling. Compare battery snapshots over equal unplugged foreground and background intervals with the same brightness and network. Inspect Android battery settings for sustained work. Avoid resetting system-wide battery history.
- [ ] Test airplane-mode startup, cached browsing, cold process recovery and a failed source refresh. Background the app after saving and use `adb shell am kill "$pkg"` before relaunching. Check Library, favourites, layout, source snapshots and reminder preferences. Avoid force-stop when testing normal delivery.

### Functional and security matrix

- [ ] Verify browser and WebView behaviour on the same network for [TimeGuessr](https://timeguessr.com/). Record time, main-document status, external result, mobile and desktop modes and WebView version. Check Retry, Back and Open in browser. Respect access controls. Web retrieval showed the landing page only. The reported 503 remains open.
- [ ] In [First Notes](https://anicodle.com/first-notes/), AniQuiz Ending and Anime Music Quiz, check tap-to-play, replay, media volume, headphone changes, background/resume and exit. Separate login or media availability from audio failure. Do not relax autoplay, mixed content or cookie controls.
- [ ] Exercise offline, timeout, 404, 503, network loss mid-play, invalid TLS and renderer recovery on controlled test pages. Verify fullscreen controls stay reachable, Back restores controls before history, popups require review, unsafe schemes stay blocked and downloads are not automatically dispatched.
- [ ] Test `adb shell am start -W -a android.intent.action.VIEW -d 'browshelf://player?url=https%3A%2F%2Fexample.org' -p "$pkg"` cold and warm. Expect Library without a website launch. Internal Play and reminder taps must still open the intended saved game. Check Chrome remote inspection for absence of an inspectable release WebView. No development launcher or menu should open.
- [ ] Use the controlled blocking fixture in the Android guide on the appropriate build. Check allowed resources, blocked counts, per-game overrides, restart and reset. Never enable release cleartext for the debug fixture.
- [ ] Deny then grant notification access. Test daily, weekly, digest, snooze, foreground, background, reboot, timezone and date rollover. Verify one delivery per expected schedule. Remove a disposable game and check for obsolete alerts. Inspect only test data with `adb shell dumpsys notification | grep -F "$pkg"`.
- [ ] Use TalkBack and the largest font/display settings in light, dark and system modes. Enable Remove animations. Check focus order, headers, labels, selected states, errors, keyboard dismissal, 48 dp targets and Back on every tab, sheet and player. Check filters, zero results, slow previews, favourite changes, rapid saves, bulk cancellation and confirmed deletion. Check overall statistics survive deletion.
- [ ] Inspect GitHub draft fields with a synthetic private URL and title. Neither should appear. Cancel before submission. Check outbound connections on a controlled device for unexpected app telemetry. Record third-party website requests separately.
