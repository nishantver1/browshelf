# BrowShelf Android development build · Phase 6.2

## Current status

Phase 6.1 notification fixes passed developer-reported device testing. For the standalone build use [Phase 6.2](#phase-62-standalone-preview). The development commands below remain available for Metro workflows.

### Historical B4 status

The developer confirmed native blocking on Krillion and both subscriptions downloaded and cached on Android. The previously empty banner is no longer visible. The B4 Kotlin sources compiled separately with cached dependencies and non-clean prebuild passed. Gradle in this sandbox cannot create a file-lock socket. Compile locally before installing. The APK found in the workspace contains the B3 filter module and lacks B4 counters.

| Component | Local source and selection |
| --- | --- |
| Expo 58.1.3, React Native 0.88.2 | Expo's bundled module map selects expo-dev-client ~58.0.23. See the [SDK 58 client guide](https://docs.expo.dev/versions/v58.0.0/sdk/dev-client/). |
| JDK 17 | React Native's Gradle plugin specifies toolchain 17. [AGP 9.2 compatibility](https://developer.android.com/build/releases/agp-9-2-0-release-notes) lists JDK 17 and Gradle 9.4.1. |
| Gradle 9.4.1 and AGP 9.2.1 | Generated wrapper and React Native version catalog. Use the wrapper, no system Gradle needed. Dependency resolution still needs verification. |
| Compile API 37, target 36, minimum 24 | React Native's gradle/libs.versions.toml and ExpoRootProjectPlugin defaults. Install the compile platform. Target SDK is a separate app setting. |
| Build Tools 37.0.0 and NDK 27.1.12297006 | Same catalog. The setup also installs CMake 3.30.5, the ReactAndroid source build default. Gradle may request other SDK components. |

## One-time setup on CachyOS

Run the following yourself in a networked terminal. The privileged pacman command performs a system upgrade on this rolling distribution. Review its proposed changes. None of the privileged steps ran during B1. The detected login shell is Fish.

```fish
cd ~/Projects/browshelf
sudo pacman -Syu --needed jdk17-openjdk android-udev curl unzip
set -gx JAVA_HOME /usr/lib/jvm/java-17-openjdk
set -gx ANDROID_HOME "$HOME/Android/Sdk"
set -gx PATH "$JAVA_HOME/bin" "$ANDROID_HOME/cmdline-tools/latest/bin" "$ANDROID_HOME/platform-tools" $PATH
java -version
javac -version
bash scripts/install-android-sdk.sh
sdkmanager --version
adb version
```

Repeat the three `set -gx` commands in new terminals or add them to your Fish configuration. Leave the deprecated ANDROID_SDK_ROOT unset or set it to the same path as ANDROID_HOME. For Bash use these equivalents before invoking the same setup script.

```bash
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
```

The script reuses an existing SDK Manager or downloads Google's pinned Linux command-line tools 13114758 to your account. It verifies the [archive SHA-256 recorded by JetBrains](https://github.com/JetBrains/kotlin/blob/master/gradle/verification-metadata.xml), asks you to review Android licences and runs [sdkmanager](https://developer.android.com/tools/sdkmanager). It supplies ADB through platform-tools. Do not install a second copy for these steps. If prompted for USB access, reconnect after installing the udev rules. Check group membership if ADB reports insufficient permissions. Do not run ADB as root.

## Install the development client and build

From the existing project with node_modules present, run the following. Run `npm ci` first.

```sh
npm ls expo-dev-client --depth=0
npx expo install --check
npm run android:prepare
cd android
./gradlew --version
./gradlew :app:assembleDebug
cd ..
```

Stop on any error. The development client is already a dependency. Prepare uses `--no-clean --no-install`. Repeat to check plugin idempotence. Use `./gradlew --offline :app:assembleDebug` when dependencies are cached. See [Expo local development](https://docs.expo.dev/guides/local-app-development/) and [continuous native generation](https://docs.expo.dev/workflow/continuous-native-generation/). Rebuild after native dependency or plugin changes. Metro handles ordinary JS changes.

Expected artifact from assembleDebug is `android/app/build/outputs/apk/debug/app-debug.apk`. Check the **merged** APK before installing. Inspect the final permission set and application ID, launch activity, schemes and network policy reference. Private release signing requires the explicit preview flag described below. Never distribute a development-signed APK.

```sh
apkanalyzer manifest application-id android/app/build/outputs/apk/debug/app-debug.apk
apkanalyzer manifest permissions android/app/build/outputs/apk/debug/app-debug.apk
apkanalyzer manifest print android/app/build/outputs/apk/debug/app-debug.apk
```

## Physical Android device

1. In Android Settings → About phone, tap Build number seven times, verify your PIN and enable USB debugging in Developer options. Some devices put Build number under Software information.
2. Connect a data-capable USB cable, unlock the phone and approve only the trusted computer's RSA fingerprint. Follow [Android device setup](https://developer.android.com/studio/run/device).
3. Run `adb devices -l`. Continue when the intended serial says `device`. For `unauthorized` approve the prompt. For an empty list check the cable, USB mode, udev rules and host USB visibility. With multiple devices use `adb -s SERIAL` for device-specific commands.
4. Start Metro in terminal one from the project root. Use USB reverse to keep Metro on localhost.

```sh
adb devices -l
adb reverse tcp:8081 tcp:8081
npm run start:dev -- --localhost --port 8081
```

5. In terminal two with the same environment, run the following to build, select the phone, install and launch using the existing Metro server.

```sh
cd ~/Projects/browshelf
npm run android -- --no-bundler
adb shell pm path com.browshelf.app
```

If the launcher does not connect automatically, enter `http://127.0.0.1:8081` in the development client. Alternatively, install the reviewed debug APK directly with `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`, then open BrowShelf on the phone. A signature conflict requires the original signing key to update in place. Stop instead of uninstalling or clearing storage. Disconnect with `adb reverse --remove tcp:8081` when finished.

**LAN:** Use a trusted private Wi-Fi network. Find the host address with `ip -4 -brief address`. Replace the example below with the workstation's private IPv4. Changing that address requires regenerating the debug resources and rebuilding the app. Start Metro in one terminal and install with the same address in the second.

```sh
npm run start:dev -- --lan
```

```sh
env BROWSHELF_METRO_HOST=192.168.1.25 npm run android:prepare
env BROWSHELF_METRO_HOST=192.168.1.25 npm run android -- --no-bundler
```

Use the LAN URL shown by Metro or enter the corresponding HTTP address on port 8081. To remove the LAN exception run `npm run android:prepare` without the variable and rebuild. **Tunnel:** If supported and external tunnelling is acceptable, `npm run start:dev -- --tunnel` requests a tunnel using the SDK 58 CLI. Use only an HTTPS endpoint. This is optional, may require network access and provider setup, and was not run here. No tunnel service is configured in the application.

## Data and verification

The development build uses `com.browshelf.app` in a sandbox separate from Expo Go. Expect a fresh library on first use. Expo Go SQLite data, settings, cookies and WebView sessions do not automatically transfer. Leave Expo Go installed and its data intact. B4 upgrades existing BrowShelf databases through migration 4. No database reset, export or automatic transfer was added. To run the existing Expo Go path use `npm run start:go`.

Record Android, System WebView, dev client version and connection mode. Verify launch into the Library, tab navigation, both themes, custom games, WebView back/forward, external handoff and session persistence. Check Stage A opt-in, exceptions, pop-up review and disabling on the local fixture. Over USB use `adb reverse tcp:8080 tcp:8080` and the fixture at `http://127.0.0.1:8080/blocking.html` with the README fixture server. Force-stop and reopen to check settings, overrides and library persistence. Test a same-key in-place upgrade. Record separate results for Expo Go and the custom build.

## Prebuild ownership and security

- The ignored android directory is generated. Keep durable changes in app.json, versioned Expo config plugins and maintained dependencies. Never patch node_modules. The security plugin uses manifest and Gradle mods, plus a file mod writing only three named network policy resources. It never replaces a WebView client.
- The main source manifest retains Internet and vibration and requests removal of camera, microphone, both location permissions, legacy shared storage and the overlay permission. The template's debug variants separately declare overlay access for development tools. Review the merged manifest again after installing the client. No overlay grant is needed for the setup commands.
- Main disables Android backup and cleartext. The template debug manifest sets the cleartext flag, but on the supported API levels the [network security configuration](https://developer.android.com/privacy-and-security/security-config) controls cleartext. Only debug and debugOptimized permit localhost, 127.0.0.1, emulator host 10.0.2.2 and an optional single private LAN address. Exceptions apply to hosts across ports and are not exclusive to Metro. Other HTTP-only games may fail in native builds. Prefer HTTPS. No extra trust anchors or certificate bypasses were added.
- The plugin disables the development client network inspector. WebView's JS configuration still requests debugging off, no file access, mixed content, geolocation or automatic windows. The library can enable debugging during native debug initialization. Keep development builds on trusted devices and verify the effective setting. No app analytics or backend was added.
- `scripts/check-android.js` validates generated source inputs after prebuild. It cannot prove the final merged manifest, installed package or runtime behaviour.

## Stage B2 integration

The installed react-native-webview 14.0.1 Fabric manager constructs a concrete client in `addEventEmitters`. It exposes no request delegate. The Android configuration callback runs earlier and cannot select that client. The plugin checks the dependency version, copies the maintained Kotlin files from `native/blocking/` and replaces the autolinked package at its existing index in MainApplication. No dependency source changes or second manager registration are needed. Keep the upstream package, manager and client as superclasses to retain module registration, Fabric Codegen props and commands, progress wiring, lifecycle, navigation, cookies, script hooks, error handling and SSL cancellation. On upgrade review the hook body, prop order, client type and package list before changing the version guard.

The player reserves the `browshelf-network-v1:` namespace of Fabric's existing `nativeID` prop. Its suffix contains the comma-separated allowlist. B3 optionally appends semicolon-separated fields for custom domains and a bit mask (1 for EasyList, 2 for EasyPrivacy). B4 adds a short session identifier and an optional saved game ID for builds with counter support. Domain validation excludes both delimiters. The module check retains the original identifier format on B2 clients. Removing the ID disables filtering. This keeps the upstream Codegen schema unchanged. The manager consumes the reserved value locally before the source loads and suppresses it from native lookup tags. Do not assign another nativeID to the game view. The data is never sent in a URL, header or injected script. The UI excludes Expo Go, but cannot distinguish a stale B1 client from B2. The menu reports intended policy only.

TypeScript resolves the game override and feature switch from the existing SQLite JSON settings. Missing or invalid network flags default off. Each client has its own volatile immutable snapshot. The UI thread publishes updates from prop changes, page starts and history callbacks. Worker threads read one snapshot without accessing the WebView, JS or SQLite. Exact set membership and suffix lookups at dot boundaries implement the README rules. HTTP(S) hosts are lowercased with a final dot removed. A matching site or destination exemption wins. Missing document context, malformed URLs, unsupported schemes and matcher errors defer to upstream. Matching subresources get an empty 200 response with no-store to avoid HTTP error callbacks. Empty data can still trigger page-level errors.

Coverage is limited to requests Android delivers to [WebViewClient](https://developer.android.com/reference/android/webkit/WebViewClient#shouldInterceptRequest(android.webkit.WebView,%20android.webkit.WebResourceRequest)). Only the first URL in a redirect chain is offered. Service workers can serve or issue requests separately. There is no ServiceWorkerClient, WebSocket filtering, TLS interception, proxy, VPN or cache purge. Frames below the main document can match. Early requests can race document callbacks during navigation. Previously loaded or in-flight resources are unaffected. The matcher logs no URLs and adds no permissions, analytics or remote code. Downloads run separately from interception. Upstream mixed-content and certificate restrictions still apply to allowed requests.

## Local network fixture

1. Run `bash scripts/test-network.sh` from the root after initializing the wrapper. This runs pure Kotlin checks including concurrent readers and the debug fixture decisions. It does not launch WebView.
2. Build, inspect and install the new debug APK as above. With a trusted USB or paired wireless ADB device and Metro connected, run `adb reverse tcp:8099 tcp:8099`. In another terminal run `python3 -m http.server 8099 --bind 127.0.0.1 --directory fixtures`.
3. Add `http://127.0.0.1:8099/network.html` as a saved game. With Network Blocking off, confirm both SVGs load and both GETs reach the terminal. Both use localhost with fresh query values. Resolve any baseline connectivity failures before continuing.
4. Enable the master and Network Blocking, reopen the game and tap Repeat. Expect game.svg loaded and mock-ad.svg unavailable. Confirm only game.svg reaches the server on Repeat. An image error alone is insufficient evidence. The extra debug rule requires the 127.0.0.1 document host and the exact localhost HTTP port 8099 and /mock-ad.svg path. Release builds ignore it. No cleartext exceptions were added.
5. Choose Always disable and repeat without reloading. Both requests should return. Try Always enable with the master off and Network Blocking selected, then Follow global settings. Open the mock SVG directly to check main-frame loading. Force-stop and reopen to check persistence. Stop the server and run `adb reverse --remove tcp:8099`.
6. Loopback names are deliberately outside the allowlist grammar. On a trusted HTTPS test page with a known request to one of the README hosts, compare the server or page result with blocking off, on, then with the exact destination or document allowed. Test a wildcard on a descendant and its apex separately. Check redirects, login, cookies, back, reload, new-window review, cosmetic styles, certificate errors and both themes. Record device and WebView versions, failures and untested cases separately.

## Stage B3 filter lists

### Distribution and storage

The only sources are [EasyList](https://easylist.to/easylist/easylist.txt) and [EasyPrivacy](https://easylist.to/easylist/easyprivacy.txt) by [The EasyList authors](https://easylist.to/). See [their licence](https://easylist.to/pages/licence.html) and [BrowShelf attribution and redistribution notes](guide.md#optional-easylist-and-easyprivacy-subscriptions). The project uses the CC BY-SA 3.0 option. Downloaded bytes stay in app-private no-backup storage. Never package a cached file as a fixture. No external includes are followed.

The existing package registers BrowShelfFilters through React Native's Android module interop. The module exposes asynchronous local selector lookup, cache/update operations and B4 counter polling and acknowledgement. The installed React Native dependency provides OkHttp. A dedicated client accepts fixed HTTPS endpoints, disables redirects, has no shared cookie jar and sets a 35 second call deadline. The provider sees the device's network address, requested list and HTTP validators. It receives no browsing URL, WebView cookies or game identifier. No custom TLS handling, permission changes or Android service are involved.

Selecting a list opts into fetching it independently of the master setting. The Library provider asks the serial worker to load saved data first, then check selected feeds at startup, on foreground return and hourly while active. The automatic interval is four days from the last successful update or revalidation, matching the inspected feed headers. Failed automatic checks retry after an hour in the same process. Manual updates bypass these intervals. A started download can finish after the app leaves the foreground. Deselecting a list stops its rules from applying and keeps its cache.

Conditional GET uses ETag and Last-Modified when available. Each successful 200 response must be plain text, fit the decoded byte cap and pass header, title, content and compilation checks. A 304 reuses a validated cache. Each file holds timestamp, validators, SHA-256 digest and original content. The digest detects local corruption, and HTTPS provides transport authentication. A same-directory temporary file is flushed and synced before rename. Publication follows successful replacement per feed. On failure the previous in-memory index and last good file remain available. First-use failures leave that list inactive. An interrupted temporary file is ignored on restart. Settings use the existing SQLite JSON value without a migration.

### Matching and resource bounds

The serial worker builds host sets, host-indexed path buckets and cosmetic indexes. Interception reads immutable snapshots. There is no JS, download, file access or SQL on a request. Custom blocks use B2 exact or explicit descendant semantics. Subscription domain anchors cover a host and descendants at DNS label boundaries. The player allowlist wins for either document or resource, followed by custom blocks, supported subscription exceptions across both feeds, then subscription and bundled blocks. The debug-only fixture remains independent.

| Accepted form | Meaning |
| --- | --- |
| `||ads.example^` | HTTP(S) host and descendant match |
| `||cdn.example/ads/file` | Case-insensitive prefix on the encoded path and query, with no explicit port |
| `||cdn.example/ads/*/pixel` | One wildcard between literal fragments, without regex evaluation |
| `@@` before a supported network rule | Allow the matching request |
| `$domain=game.example` | One positive document host including descendants. Blocking additionally requires the request Referer hostname to equal the current document host. Exceptions favor allowing within the document scope when the header is absent. |
| `##.advertisement`, `game.example###ad-slot` | Generic or single-site class or ID, with descendants for site rules |
| `game.example#@#.advertisement` | Exclude that downloaded selector on this site and descendants |

The parser accepts ASCII host labels and a restricted literal URL alphabet. It skips unsupported lines as units, including third-party, resource-type, exclusion or multi-domain options, regex, multiple wildcards, unanchored patterns, complex CSS, scriptlets and conditional sections. Unsupported exceptions cannot cancel supported blocks. Counts cover parsed rule lines, including duplicates. Invalid counts cover detected malformed forms such as broken host labels or missing selectors. Comments, blank lines and metadata are excluded. Unsupported syntax is counted as skipped. This is partial coverage of both feeds, with no claim of ABP or uBlock Origin compatibility.

- Limits per feed are 6 MiB decoded, 150,000 lines, 65,536 characters per raw line, 40,000 complex network rules and 12,000 cosmetic rules. Rules over 512 characters are skipped. Validation requires the expected title and supported Adblock Plus header, at least 1,000 recognized rules, fewer invalid than supported rules and at least 70% of the prior supported count. Rejected updates leave previous counts displayed.
- URLs over 8,192 characters pass through. The host limit is 253 characters. Paths in rules are at most 128 characters. Exceeding 128 candidate checks or eight wildcard checks per list fails open for the subscription decision. No downloaded regex is compiled.
- At most 256 downloaded selectors are emitted per page. Kotlin and TypeScript both require one simple ad-marked class or ID. App-owned CSS narrows each marker to empty divs and asides without role, tabindex, inline click handler or contenteditable attributes. No generic iframe or canvas rules are added. The page hostname is rechecked at injection. Dynamic slots match CSS automatically and filling a slot removes its empty match. The owned stylesheet is replaced or removed on policy changes. Empty space caused by layout, nonempty wrappers, shadow DOM or embedded frames can remain. Only the fixed app script runs.
- Missing WebView context, redirects, service workers and in-flight requests have the B2 limitations above. Early requests during cold cache loading can proceed before publication. The page may need a reload. List matches can break sites and dynamic updates cannot undo already completed requests.

### Physical B3 checks

1. Run `bash scripts/test-network.sh` for offline synthetic data tests and a desktop JVM timing sample. Run the non-clean preparation, APK build and manifest inspection above. Install in place on the authorized device. Record versions and confirm previous game overrides, allowlist and appearance. New subscriptions should both be off.
2. Select one list, verify status and counts, then enable the other. Tap Update filter lists. Confirm the timestamps advance after successful validation. Where available, use debug breakpoints on the response status to distinguish a 304 from a 200 without recording browsing URLs. Disable each list separately.
3. After a successful update, turn off connectivity and retry. Expect a failure with cached counts intact. Force-stop and reopen with Metro available over ADB reverse. Check cache restoration and filtering with local content, then restore connectivity. Interrupt a download on a test device and repeat. No data clearing is necessary.
4. Repeat the B2 loopback procedure above. Test a controlled HTTPS game with a separate resource host. Add the resource host as a custom block, then allow it. Verify the resource returns, main navigation works and the per-game off switch restores requests. Test a known supported list rule separately without a custom block.
5. Check dynamically added advertisement slots and interactive controls. Compare Krillion with network and cosmetic features independently switched. Its [privacy notice](https://krillion.io/privacy) describes the provider but does not establish the live container. If WebView inspection is available on a trusted debug build, inspect the actual empty element, its ancestors and computed layout. Record only the minimal relevant markup without account or URL data. No Krillion-specific selector was added. Verify Wordle, sessions, popup review, back navigation, Light, Dark and System modes.

## Stage B4 statistics and performance

### Counters and storage

The per-view native policy holds a session ID and a saved game ID when available. React creates the session once per player mount and reuses it through WebView recreation. Disposable views have their policy disabled on drop. A navigation or configuration change observed during matching causes that decision to fail open. The cosmetic hook discards asynchronous results from superseded pages and avoids rewriting an identical owned stylesheet.

Only an HTTP(S) subresource that receives the empty blocking response increments the counter. User exemptions win first. Explicit custom blocks are decisive. For other matches either subscription can exempt the request. When several remaining sources match, attribution uses bundled, EasyList, then EasyPrivacy in that order. The debug fixture counts as bundled. Attribution describes which matching rule received credit. It does not identify a distinct ad. Reloads that issue fresh blocked requests increase totals. Opening statistics, backgrounding the app and reading counts do not.

A synchronized Kotlin accumulator groups pending counts by local calendar day, saved game ID and source. It maintains separate, temporary per-session totals. Request workers touch neither SQLite nor JS. A focused, visible toolbar reads the session every two seconds. Only the indicator owns that state. The statistics screen reads on focus, foreground return, manual refresh and once per minute while visible.

The serialized library queue flushes every 15 seconds in the foreground, on app-state transitions, player exit, statistics reads and reset. One immutable batch stays available until acknowledged. A transaction updates independent source, day and saved-game totals and the last committed batch ID. After a lost acknowledgement the same ID is safe to retry. No persistent row links a date to a game or contains a request URL, page title, session identifier or resource history. Saved game titles are joined from the existing library at display time. Deletion cascades only to the game aggregate. Late updates to missing games contribute to combined totals without recreating the game.

Migration 4 runs in the existing migration transaction. Daily rows expire beyond the current local day and preceding 29 days. Overall totals come from the source totals. A confirmed reset clears all three aggregates and advances the SQLite generation. Native counters discard the previous generation on synchronization. A crash, force-stop or OS termination can lose counts that have not yet committed. App-state callbacks cannot guarantee a final flush. The existing forward-schema guard will prevent a schema-3 JS bundle from reopening a version-4 file. Do not downgrade the bundle or clear storage to work around this.

The app checks native methods before sending extended configuration. A B3 APK keeps subscription controls but needs a rebuild to display live counts. B2 retains its allowlist-only configuration. The statistics screen explains missing counter support. Neither Expo Go nor an older APK can acquire the B4 native implementation through Metro alone.

### Reliability and desktop measurement

Matching delays path normalization until a host has complex rules and only parses Referer for domain-restricted candidates. Host sets already deduplicate simple rules. Complex buckets check duplicates up to the candidate budget. Source indexes remain separate to preserve independent switches and exceptions. The 128-candidate and eight-wildcard safety limits still fail open. Cache reads use the known remaining file size to avoid extra full-buffer copies. A valid 304 reuses the compiled snapshot. An unreadable local copy on 304 triggers an unconditional request. Failed updates can retry after the existing one-hour backoff even if the previous success is recent.

Matching update requests share an in-flight promise. Foreground checks skip fresh data. Loading UI has a 90-second deadline, which does not cancel a running native request. Native OkHttp calls retain their 35-second deadline per list. Earlier snapshots stay active during validation. The app still permits early requests before cold cache publication. No subscription or statistics transfers occur on the interception path.

Run `bash scripts/test-network.sh --benchmark`. The optional benchmark uses generated host-only entries sized to the reported 57,797 and 48,098 supported entries. Every 100,000-request run checks exactly 50,000 hits. It includes a mixed-case path, query and referrer. In three alternating desktop Java 17 JVM launches per version, the median of 15 warmed samples was 88 ms for B3, 60 ms for B4 matching alone and 63 ms with B4 counters enabled. Median synthetic generation plus compilation was 166 ms before and 159 ms after. Approximate retained heap delta after GC was 11,069 KiB for both medians. These are local samples, not thresholds or Android measurements. They exclude WebView and SQLite costs and do not reproduce the actual subscription rule mix.

### Build and permissions

From the project root, use the configured Java 17 and SDK environment.

```sh
npm run android:prepare
(cd android && ./gradlew --offline :app:assembleDebug)
```

Stop if compilation fails. The sandbox error was `java.net.SocketException: Operation not permitted (Socket creation failed)` while constructing FileLockContentionHandler. A previously built APK can remain at the output path.

```sh
apk=android/app/build/outputs/apk/debug/app-debug.apk
apkanalyzer manifest application-id "$apk"
apkanalyzer manifest permissions "$apk"
apkanalyzer manifest print "$apk"
adb devices -l
adb install -r "$apk"
```

The existing pre-B4 debug APK declared INTERNET, VIBRATE, CHANGE_WIFI_MULTICAST_STATE, ACCESS_NETWORK_STATE, SYSTEM_ALERT_WINDOW, ACCESS_LOCAL_NETWORK and the app-specific DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION. Compare the newly generated artifact separately. Inspect network security settings and confirm there is no added permission for statistics. Keep release restrictions in place.

### Controlled device verification

1. Start Metro and the [loopback fixture](#local-network-fixture) with ADB reverse. Save the game. Leave subscriptions and cosmetic filtering off for the first run. Note the current total instead of resetting real data.
2. With network blocking off, verify both SVGs load and both GETs appear in the server terminal. The session should remain at zero. Turn on Network Blocking and the master switch and reopen the game. The initial probe itself should contribute one blocked request. Wait two seconds for the indicator.
3. Record the current count, then tap Repeat three times, waiting for completion between taps. Expect three additional game.svg GETs, no mock-ad.svg GETs, and three further blocked requests credited to the bundled source. A failed image alone is insufficient proof. Compare deltas on the shield, Today, saved game and source rows. Ignore unrelated favicon requests.
4. Select Always disable and repeat. Both GETs should return with no count increase. Restore blocking and check fullscreen, Back, refresh, game-start navigation and returning from statistics. Reopening the player should start a new session. Switch games and check that counts stay separate. Background and resume repeatedly without issuing requests. Compare totals after a normal exit and restart.
5. With both subscriptions cached, try Krillion and a controlled HTTPS site with a known resource host. Verify a custom block then an allowlist entry for that host. Use disposable entries for deletion checks. Verify Cancel preserves statistics. Only confirm reset on a test profile where discarding counts is acceptable. Check saved games, settings and subscriptions survive. Repeat with large fonts, dark, light and system appearance. Remove the reverse mapping and stop the fixture server afterward.

### Android measurements

Use the same physical device, build variant, WebView version, page and interaction sequence in each trial. Record the Android version and list counts. Establish a cold baseline with both subscriptions off in a fresh process. Then enable both cached subscriptions, wait for completion and repeat from a fresh process. Disabling a list in a warm process can leave its immutable index resident. Leave app data intact.

```sh
adb shell dumpsys webviewupdate
adb shell dumpsys meminfo com.browshelf.app
adb shell dumpsys gfxinfo com.browshelf.app reset
# Repeat the same gameplay and navigation sequence.
adb shell dumpsys gfxinfo com.browshelf.app framestats
adb shell dumpsys meminfo com.browshelf.app
```

Collect at least three samples per condition after launch, during play and after repeated player exits. Compare total PSS, Java heap, native heap and janky frames. Check WebView renderer processes separately where available. Use Android Studio's memory and CPU profilers for allocation peaks during cache load and manual updates. Record cold startup and time to first playable frame separately. Keep Metro and debugger configuration consistent. Do not capture or export browsing URLs. No Android measurements are implied by the desktop figures.

## Phase 6 local reminders

Expo Notifications 58.1.11 is locked. With the JDK and SDK environment above, run from the project root.

```bash
npm ci
npx expo install --check
npm run android:prepare
npx expo export --platform android
(cd android && ./gradlew :app:assembleDebug)
apk=android/app/build/outputs/apk/debug/app-debug.apk
apkanalyzer manifest permissions "$apk"
apkanalyzer manifest print "$apk"
```

Inspect the merged manifest before installing in place. The [SDK 58 library manifest](https://github.com/expo/expo/blob/sdk-58/packages/expo-notifications/android/src/main/AndroidManifest.xml) adds POST_NOTIFICATIONS for visible alerts (runtime grant on Android 13+) and RECEIVE_BOOT_COMPLETED to restore alarms after restart. Check that NotificationsService remains non-exported and handles boot and package replacement. VIBRATE already existed. No exact alarm grant is requested. Compare every permission with the B4 baseline above. The actual merged delta remains unverified.

[Expo's Android dependency](https://github.com/expo/expo/blob/sdk-58/packages/expo-notifications/android/build.gradle) includes Firebase Messaging classes. BrowShelf configures no Firebase project or push registration. The security plugin removes the Firebase init provider, messaging services and receiver. App config blocks C2DM receive, advertising ID and wake lock. Verify these removals, no unexpected exported components or additional grants, and unchanged network security before accepting a build.

### Scheduling and recovery

The Library write queue serializes edits with statistics and schedule reconciliation. Migration 5 uses the saved game ID as the unique reminder key and reserves digest for the global row. Foreign keys cascade on deletion. Changing a URL drops its digest membership. The last removal disables the digest. The app commits SQLite first, then compares its desired schedules with Expo's pending requests on startup, resume and relevant edits. Deterministic identifiers include the game, content revision, local schedule, zone and offset. A date trigger holds the independent snooze. Expired snoozes and missed occurrences are skipped. There is no catch-up burst.

[Expo calendar triggers](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) use one daily or one weekly trigger per chosen weekday. Android handles local calendar transitions. Reopen after changing timezone to refresh alarms. DST gaps or repeated hours can shift delivery. Battery restrictions, Doze and force-stop can delay or suppress it. The next time shown is a calendar estimate. SQLite and Android cannot commit atomically. A failed cancellation may leave a stale alert until Retry or the next successful reconciliation. Denied permissions suspend scheduling while retaining preferences.

The root response listener waits for SQLite and Router readiness, reads the last response and deduplicates live events. Only a current saved game supplies player parameters. No notification URL enters the player. The foreground handler presents local alerts. Snooze opens the app for the delay choice.

### Physical verification

- Upgrade a populated v4 client in place. Check Library, player settings, subscriptions, blocking and totals. Confirm no prompt on startup, browsing or sending an unauthorized test.
- Deny, grant, revoke and disable the channel. Resume and test foreground and background delivery. Check weekly, daily and multiple weekday schedules, edits, snoozes and deletion offline.
- Tap from a cold process, background and open app. Check one player opens, stale deleted games are ignored and digest opens Library. Check restart, update, timezone and DST changes for duplicates.
- Check Light, Dark, System, TalkBack and large text. Record Android version and battery restrictions separately for emulator and physical runs.

## Phase 6.1 notification presentation

SDK 58 maps Expo importance 3 to MIN. The legacy channel could silently minimize alerts. The old requests already supplied title and body. Check visibility on an unlocked device separately from lock-screen privacy and collapsed groups.

Install the rebuilt APK in place for the transparent controller icon and Android clock reader. Open BrowShelf once. The first reconciliation replaces old scheduled identifiers with versioned ones. It leaves Android channels intact, respects a disabled legacy channel and creates only the requested sound/vibration combinations. Audible channels use Expo HIGH and Android's default sound. Quiet channels use DEFAULT and null sound. The foreground sound flag remains permissive because Expo gates vibration with the same flag. Request content and channel settings determine which effects are enabled. Android overrides, volume and Do Not Disturb still apply.

Check all four combinations with Send test notification and scheduled alerts. Compare each message style with the preview. Verify expanded text and icon in foreground, background and after process exit, including both actions, digest and snooze. Switch Android's clock format and resume. Verify midnight, noon and evening values, unchanged schedule times and no duplicate alerts. Older binaries fall back to the locale clock convention.

## Phase 6.2 standalone preview

### Signing and preservation

The workspace development APK uses package `com.browshelf.app`, version code 1, and the certificate of the existing local Android debug keystore. The preview keeps these identifiers to permit an update in either direction at the same version. The public certificate SHA-256 is pinned in `scripts/audit-preview.py`. The installed phone certificate must be checked separately. Changing to an independent distribution key would normally prevent an in-place update. Never publish or share this development-signed build. Keep the existing keystore private, outside version control, and avoid clean regeneration.

The preview plugin makes signing with this key opt-in via the Gradle property `browshelfLocalPreview`. Ordinary release assembly has no preview signing configuration enabled. No passwords are passed by the scripts. The app continues to use the same SQLite schema 6 database, app-private filter storage, WebView profile and Android notification channel IDs. The Expo receiver handles package replacement and startup reconciliation compares scheduled requests with saved reminders. Open the preview once after installation. Android can delay alarms, especially after restart or under battery restrictions.

### Build and inspect

Use the configured SDK, Build Tools 37.0.0, JDK 17, Node and Python 3.11+ from the project root. On a fresh checkout install dependencies using `npm ci`. The existing development checkout can reuse node_modules.

```bash
cd ~/Projects/browshelf
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/build-tools/37.0.0:$PATH"
npm run android:preview
```

ARM64 is the recommended private preview. Use `npm run android:preview -- --abi universal` to include all four architectures. The other options are armeabi-v7a, x86 and x86_64. Append `--offline` for cached Gradle dependencies. See the [size analysis and shrinking fallback](apk-size.md). Stop on build failure, even when an older named APK exists.

```bash
npm run android:audit
apk=dist/previews/browshelf-arm64-v8a.apk
apkanalyzer manifest print "$apk"
```

The React Native release task uses Expo export:embed and Hermes. Metro tooling runs at build time only. The release variant disables debugging and developer UI, uses the main HTTPS-only network configuration without development domains and omits the development scheme. The debug fixture requires BuildConfig.DEBUG. The preview retains R8 by default and leaves resource shrinking off. Android HTTP URLs can fail under this release policy. Use HTTPS games for acceptance.

The audit checks the signed binary, embedded bytecode, version, the selected ABI or all four for universal builds, final manifest and compiled network policy. Expected permissions cover internet access for websites and list updates, optional network state, notification posting, vibration, boot restoration and the app-specific AndroidX receiver permission. Release removes launcher badge, attribution and local discovery permissions. Review any unexpected permission before installation. Only MainActivity should be publicly accessible. The optional AndroidX ProfileInstallReceiver must require android.permission.DUMP. The Expo notification receiver and forwarder must remain private. The audit also checks for disabled updates, backup and cleartext, and rejects developer or remote messaging entry points.

### In-place installation

If ADB is available, compare the installed base APK first. This reads the installed APK into a temporary directory without copying user data. Run in Bash with the environment above.

```bash
(
  set -eu
  apk=dist/previews/browshelf-arm64-v8a.apk
  temp=$(mktemp -d)
  base=$(adb shell pm path com.browshelf.app | tr -d '\r' | sed -n 's/^package:\(.*\/base.apk\)$/\1/p')
  test -n "$base"
  adb pull "$base" "$temp/base.apk"
  npm run android:audit -- "$temp/base.apk"
  adb install -r "$apk"
)
```

Alternatively transfer the audited APK to the phone, open it in Files and accept only an **Update** for BrowShelf. Stop if Android offers a fresh install, reports an incompatible signature or refuses a downgrade. Preserve the existing installation and recover the matching signing identity or correct the build version. Never uninstall, clear storage or force a downgrade. ADB is optional for installation and unnecessary for operation.

### Physical acceptance

- [ ] Record Android version, device ABI, APK hash and size, Library contents, player and blocking preferences, list timestamps, totals, reminder times and notification settings before updating.
- [ ] Stop Metro, disconnect the computer and turn off wireless debugging. Launch from the icon in airplane mode. Verify direct Library startup, covers, settings and saved records without developer prompts.
- [ ] Check both clock formats and Follow system. Compare individual schedules, digest selection and pending snoozes. Send a test and schedule near-term alerts offline. Check visible text, sound and vibration.
- [ ] Test taps and Play now from foreground, background and cold process start after dismissal from Recents. Avoid Android Force stop, which suppresses alarms. Confirm exactly one correct player opens, even if the website needs connectivity. Check digest to Library, snooze and no duplicate recurring alerts.
- [ ] Restart the phone and check restoration. Edit, disable and delete a temporary reminder and confirm cancellation.
- [ ] Restore internet without reconnecting Metro. Verify HTTPS WebView play, sessions, navigation, fullscreen and browser identity. Check cached EasyList and EasyPrivacy, explicit refresh, per-game blocking overrides and persistent statistics after relaunch.
- [ ] Verify cleartext denial, blocked unsafe schemes, unchanged permission restrictions, no launcher for development tools and no requirement for Expo Go. Record any OEM notification restrictions separately.

## Phase 7.1 — Community catalog engine

The developer reported a working standalone Phase 6.2 APK on a physical device. Rebuild for Phase 7.1. The existing package registers BrowShelfCatalog and the Expo plugin copies native/catalogs during non-clean preparation. The dedicated client uses the existing OkHttp dependency. Expo Go and older clients cannot perform these downloads.

Run `npm run android:prepare`, `bash scripts/test-network.sh`, and the Phase 6.2 preview build and audit procedure. Keep the installed app and its signing identity. After the first schema 6 launch, older bundles reject the migrated database. Avoid rolling back to Phase 6.2.

- [ ] Upgrade in place and compare saved games, settings, reminders, notification channels, WebView sessions and blocking counters. Confirm 14 built-ins offline and no automatic catalog traffic.
- [ ] In a developer harness call the [engine API](catalog-format.md) with a controlled public HTTPS source. Check 200 then 304, cancellation, compressed oversized responses, offline restart and refused redirects. Confirm a hostname resolving to a private address never reaches the HTTP server. No Browse controls are present in this phase.

## Phase 7.2 community catalog management

The standalone client embeds the Browse UI. Rebuild with `npm run android:preview` using the [existing environment and signing setup](#build-and-inspect), audit the resulting APK and follow [in-place installation](#in-place-installation). Phase 7.2 reuses the Phase 7.1 native module and schema 6. A 6.2 installation migrates on first launch. Keep a compatible bundle and preserve the existing installation and data.

### HTTPS fixture setup

Use an authorized, access-controlled test host with a publicly routable DNS name, valid Android-trusted certificate and direct HTTPS response. An IP allowlist for the test device’s public egress can keep the fixture private without authentication in the app. Arrange this only when test hosting is authorized. There is no published sample URL in the project. Serve [sample.json](../fixtures/catalogs/sample.json) as UTF-8 JSON with status 200, ETag and Last-Modified. Verify the actual device-facing endpoint responds without a redirect or login page. On the workstation, set `CATALOG_URL` to that real HTTPS URL, then compare the exact response to the fixture.

```bash
(
  set -eu
  file=$(mktemp)
  trap 'rm -f "$file"' EXIT
  code=$(curl --proto '=https' --max-time 15 --silent --show-error --output "$file" --write-out '%{http_code}' "$CATALOG_URL")
  test "$code" = 200
  cmp fixtures/catalogs/sample.json "$file"
)
```

Keep the production DNS, TLS, redirect and size checks enabled. Loopback, emulator aliases, LAN servers, IP literals and self-signed certificates are unsuitable. Do not publish a catalog to perform this test.

### Physical device checklist

1. Record the Android and WebView versions, APK hash, games, preferences, schedules, notification settings and counters. Update in place, disconnect Metro and launch offline. Confirm all 14 Featured games, search, covers, custom websites and existing Library records. Check that startup causes no catalog requests.
2. Reconnect and open Browse → Sources. Enter the verified address. Expect Sample games by BrowShelf, 11 games and the matching description. Discard, reopen and confirm no installed entry. Preview again and confirm once. Verify confirmation sends no second GET and adds no Library games. Retry the same URL and a second URL with the same ID.
3. Search Catalogs for Contexto and a tag such as semantic. Test a description substring, categories, source filtering and no matches. Inspect destination and attribution. Check a saved game shows In Library. Add an unsaved game and edit its title, category, favourite and player preferences. Select two others, review URLs, cancel, then confirm. Check for one Library copy per normalized URL.
4. Have the test server return 304 on matching validators. Check the successful check time advances. Serve a valid changed version at the same URL with a new validator and updated entry URL. Verify the saved Library copy is unchanged. Check the server receives no cookies, history, reminder or Library data. Use a test cover URL and confirm no artwork request occurs.
5. With a second distinct test ID, disable one source and run Refresh all enabled. Check only enabled hosts receive requests. Re-enable, make one return 503 and check the other updates. Repeat with malformed JSON, an oversized body and a redirect to a controlled private destination. Verify the redirect is never followed. Delay a response, cancel manually, then repeat while switching to Featured.
6. Launch again in airplane mode. Verify cached search, details, failed refresh notice and unchanged successful check time. Cancel removal and confirm the source stays. Then confirm removal and verify saved games and their preferences survive another restart.
7. Exercise dark, light and system appearance, large fonts, TalkBack, small screens, keyboard, rotation and Android Back. Recheck a WebView session, filtering, statistics, reminders and notification taps. Record any remaining failures separately from automated checks.

## Phase 7.3 WebView recovery and TimeGuessr

Initial physical testing of Phase 7.2 was reported successful. Phase 7.3 requires its own in-place build and device checks. Follow [Build and inspect](#build-and-inspect) and [In-place installation](#in-place-installation). The standalone release includes the new UI and native frame guard. The diagnostic log is debug-only. See [catalog release steps](official-catalog.md) for the independent, optional catalog.

### Evidence and remaining uncertainty

- The built-in and draft catalog destinations are [https://timeguessr.com/](https://timeguessr.com/). The www address redirected to this root. A web research client could read the game menu. The sandbox shell could not resolve the host for either attempted user-agent comparison. No user-agent-specific HTTP status was measured. A browser success elsewhere does not establish WebView compatibility.
- Android's [HTTP error callback](https://developer.android.com/reference/android/webkit/WebViewClient#onReceivedHttpError(android.webkit.WebView,%20android.webkit.WebResourceRequest,%20android.webkit.WebResourceResponse)) can report subresources. The installed react-native-webview 14.0.1 RNCWebViewClient checks request.isForMainFrame before dispatching TopHttpErrorEvent. Its JS HTTP event does not carry that flag. The existing code therefore provides no evidence that an image failure caused this 503. BlockingClient now checks at the boundary too. The JS policy ignores any explicit non-main-frame flag. A completed history notification leaves the failure visible. A valid failing redirect updates the destination for handoff.
- NetworkPolicy bypasses main frames before built-in, custom, EasyList or EasyPrivacy matching. A blocked resource receives an empty synthetic 200. Cosmetic CSS runs after page load. Blocking can still affect scripts or site dependencies. The device's actual lists and network path have not been inspected.
- Mobile uses Android System WebView's default identity. Desktop uses the existing Linux Chrome 145 identity on the next launch. This does not change the engine. Persistent first-party storage, DOM storage and caching remain enabled. Third-party cookies, mixed content and certificate bypass remain disabled. External browsers may have different cookies, rendering engines or site access decisions.
- No explicit rejection of embedded browsers was established. Temporary upstream failure, a gateway or CDN decision, cookies and client-specific behaviour remain possibilities. No automatic retry, challenge workaround or site-specific user-agent change was added.

### Device reproduction

1. Record device and Android versions, active WebView provider/version, browser version, app build and time of the observation. Compare the same root in the external browser and BrowShelf on the same network. Record host and status only. Never capture cookies, headers, query parameters or browsing history.
2. In an approved debug build use `adb logcat -s BrowShelfHTTP:D`. Only errors on the exact timeguessr.com host are reported with a fixed hostname, numeric status and main-frame Boolean. Other hosts, including asset subdomains, are intentionally omitted. No debug output is expected from this hook on release builds. A main=true 503 establishes a document response, without identifying the server's reason.
3. Save TimeGuessr explicitly if per-game preferences are needed. Compare Mobile and Desktop after closing and relaunching. Use **Content blocking and options → Always disable**, then Retry once. Compare against the original settings with cosmetic and network features isolated, including each already configured subscription. Restore previous settings. Avoid repeated attempts on 429 or a challenge. Use Open in browser when required.
4. On a controlled test origin, serve a successful document referencing an image or iframe returning 503. Check that the main document remains interactive. Then return 403, 404, 429, 500, 502, 503 and 504 on the document itself. Check the status message, retry after restoring 200, external handoff, per-game settings and Exit in normal and fullscreen modes. Verify no automatic loop. Check a first-party session survives Retry and reopening.
5. Verify saved games, settings, reminders, counters and Featured survive the update. Keep the existing signing identity and application data. Do not downgrade to a pre-schema-6 bundle.

## Phase 7.4 Community contributions

1. Follow [Build and inspect](#build-and-inspect) and [In-place installation](#in-place-installation). Keep existing app data and check Library, reminders, theme, website session and blocking preferences after the update.
2. With the source absent, start offline and visit Browse → Sources. There should be no request or error until you tap Preview official catalog. Check that a failed preview cannot install or recommend. Go online and [verify the release](official-catalog.md#verify-the-hosted-file). Compare the recommended preview with the live name, description, author, version and game count. Discard, preview again and confirm once. Check that disabling the source still prevents a second installation and that Library is unchanged. With an existing source, keep it and check duplicate prevention and manual refresh instead.
3. Check Settings → Community in light, dark and system modes. Open each draft, then cancel. Check the two project links. Review the suggestion draft on GitHub without submitting. Check back navigation, large fonts, scrolling and rotation.
4. Report a community game from details and from player options. Try all seven reasons. For a private game, confirm no title or address is copied. A reviewed URL may contribute its bundled public name. Verify that cancelling and dismissing never launch GitHub. Check browser handoff failure on a test profile with no handler. The draft should remain available for manual retry.
5. On a genuine main-frame failure, select Report WebView issue. Check HTTP status starts off, opt in, cancel and reopen to check reset. Inspect the confirmed draft without posting. Verify retry, browser fallback, per-game blocking and exit still work. Follow the TimeGuessr procedure above if a 503 occurs. Its cause remains unconfirmed.

BrowShelf uses the system HTTPS handler outside the game WebView. Android may route GitHub links to an installed app. Verify the title and body survive handoff in the chosen browser. Never include private URLs or captured session data in a public issue.
