# Phase 10.1D · Production security review

Reviewed 19 December 2026 for `com.browshelf.app` 0.1.0 (code 2), ARM64. The earlier candidate had APK SHA-256 `fc74e74dfa2d6b5939a2e8def0247b3b0e4aa4fe75d0e0ada325977728d13a31`. It predates the cover, browser and offline license changes and must not be published. The earlier Phase 9.1 evidence below describes a different build.

## Advisory results

The developer ran both npm audits and the production APK audit locally. The full npm graph reported **22 moderate** findings. The `--omit=dev` graph reported **3 moderate** findings. Neither reported high or critical findings. These counts include affected parent packages in Jest and Expo dependency chains. They are overlapping reports, not 25 distinct vulnerabilities. The counts are developer-reported. Local npm audit logs supplied advisory IDs and ranges. The registry was not queried again for these totals.

| Advisory | Affected installed versions | Fixed boundary relevant to this build |
| --- | --- | --- |
| [minimatch pattern amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249) | 9.0.9, 10.2.6 | 11.0.1 |
| [minimatch literal escaping](https://github.com/advisories/GHSA-c859-jr93-m5j4) | 9.0.9, 10.2.6 | 11.0.8 |
| [glob cancellation](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) | 10.5.0 | 13.0.7 or 14.0.2 |
| [glob ignore expansion](https://github.com/advisories/GHSA-qxr8-q827-836c) | 13.0.7 | 14.0.6 |
| [glob absolute exclusions](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) | 7.2.3, 10.5.0, 13.0.7 | 14.0.6 |

The version comparison uses the published advisory ranges. The installed minimatch 3.1.5 and 11.0.12 copies fall outside these two minimatch ranges. This table addresses the identified advisories only.

## Does the APK execute these packages?

**No affected runtime implementation was identified.** The non-development npm tree includes `expo@58.1.3 → @expo/fingerprint@0.22.0 → minimatch@10.2.6`. Fingerprinting compares project file paths during tooling operations. The installed glob copies are development dependencies. npm classification alone cannot identify what Metro ships.

- The signed APK and the retained unsigned build have identical contents for all 1,277 ZIP entries. The APK passed the independent pinned audit and checksum validation. The embedded Hermes asset and local release bytecode match SHA-256 `5e3203760eed1fb59eb740b6b0808d48071b84cc02239ae64ad541c9a0db9a3f`.
- The production Metro packager map has 1,385 sections and the composed Hermes map lists 1,334 sources. Neither lists glob, minimatch, Jest or @expo/fingerprint package paths. The only mapped @expo/cli file is the Metro require shim. The [package inventory](licenses/release-inventory.md) records the 57 packages in the composed map.
- Scanning mapped source contents and the bytecode for distinctive API and implementation names found no minimatch, globSync, globIterate, globStream, globparts or braceExpandMax markers. The app's hostname matching and Kotlin network rules operate independently of Node filesystem expansion. No application route from catalog data, game URLs or lists to those Node APIs was found.
- These are static checks with retained build maps. The maps are separate build records and are not signed into the APK. String absence alone cannot exclude renamed code. This review does not cover arbitrary JavaScript served by websites, other advisories or every runtime behavior.

To repeat locally on the signing workstation, preserve matching build maps before another build. From the repository root run the following without exporting the maps publicly.

```sh
npm ls glob minimatch --all
npm ls glob minimatch --omit=dev
npm run android:release:audit
python3 scripts/check-release-globs.py
```

## Accepted residual risk for v0.1.0

The release owner accepts the remaining moderate development and build-tool findings for the locked Expo SDK 58 baseline. Scope is limited to the five advisories above. No forced dependency changes are authorized. The previous APK's evidence is historical. Confirm the same exclusions in the fresh release maps and APK before distribution. Reopen the decision on a severity change, evidence of runtime reachability, a dependency change or the next release, whichever comes first. The acceptance does not cover newly reported vulnerabilities.

## Remediation decision

Keep the SDK 58 lockfile for this candidate. The developer reports that forced remediation selects Expo **52.0.49** and Jest **30.4.2**. That changes the native SDK baseline and testing stack. No forced fix, override, manifest change or lockfile rewrite was applied.

The installed fingerprint package requires minimatch `^10.2.6`. Jest config requires glob `^13.0.6` and the installed glob 13 requires minimatch `^10.2.2`. The fixes covering both minimatch issues and all relevant glob issues cross those major-version boundaries. No complete in-range replacement was established. Offline Expo compatibility checking reported dependencies up to date and warned that offline validation is unreliable. This does not rule out a newer compatible upstream release.

On a separate review branch, check for SDK 58-compatible Expo and fingerprint updates, then update Jest and its tooling within the supported test matrix. Prefer parents that declare compatible patched ranges. Compare lockfile changes and rerun both npm audits, online Expo dependency checks, unit and native checks, prebuild, release build, binary audit and map inspection. A changed artifact needs new hashes and device verification. Avoid overriding every historical glob/minimatch consumer to one major version.

## Residual build risk

Hostile repository paths, patterns or ignore settings could consume build CPU or memory, extend filesystem traversal or produce wrong includes and exclusions. Tooling runs with the developer or runner's file access. Keep secrets outside the checkout and untrusted jobs. Use isolated disposable CI workers, a frozen lockfile, timeouts and read-only permissions. Review changes to scripts, workflows, ignore patterns and dependencies before running on a signing host. Inspect exactly what is staged and packaged independently of glob exclusions. Track the moderate findings until compatible updates are available.

## Final source and APK scan

On 19 December the proposed Git set comprised 231 untracked files and zero tracked files. Git had zero commits or stored objects. There is no earlier local history to inspect. The scan included hidden public files and all 1,277 decompressed APK entries. It checked credential-bearing URLs, common provider tokens, key headers, literal credential assignments, local paths, database signatures and sensitive filenames. The five source URL matches were example-domain rejection tests. No apparent live credentials, signing keys, user databases or environment files were identified in the proposed public set. Pattern scanning cannot establish absence of every secret.

The private release keystore is outside the repository with mode 0600 and one hard link. Only the generated debug keystore was found inside the working tree. Git ignores it and the Android, dist, dependency and local cache trees. Keep them excluded. Confirm the actual staged tree before the first commit.

**Privacy decision required.** Five absolute Gradle cache path occurrences expose the local account name in four signed ARM64 binaries. The affected files are `libappmodules.so`, `libreact_codegen_rngesturehandler_codegen.so`, `libreact_codegen_rnscreens.so` and `libreact_codegen_safeareacontext.so`. These React Native header references are identifying metadata. No password or key was found in them. If the maintainer wants to avoid that disclosure, rebuild from a neutral home and cache path with fresh native outputs, scan again, then sign, audit, update hashes and retest. Editing the signed APK would invalidate its signature.

## Historical Phase 9.1 security and privacy audit

Reviewed 18 December 2026. Scope includes the application source, maintained Android modules and plugins, pinned WebView integration, installed packages and a prior local preview. The [release checklist](release-checklist.md) tracks open gates. No critical defect was confirmed in this review. Runtime and supply-chain coverage is incomplete.

## Changes and trust boundaries

- **External launches.** Previously an external player path could supply a valid website and a misleading title. Production Expo Router system links now land on Library for cold and warm opens. Development routing remains available. Normal internal navigation still validates the game URL. Verify Android routing on the rebuilt APK.
- **Navigation.** The pinned Android WebView 14.0.1 client can allow navigation on a JavaScript decision timeout. The custom client now rejects unsupported schemes, empty authorities, user information, backslashes and encoded authority delimiters before delegating. The shared JS validator also rejects ambiguous authorities before normalization. Ordinary HTTP(S) query escaping remains supported. This gate covers navigation callbacks only. It cannot inspect every request. Games can navigate between hosts. Check the hostname before entering sensitive data. See [Android URI guidance](https://developer.android.com/privacy-and-security/risks/unsafe-uri-loading).
- **Browser capabilities.** The manager replaces the upstream download listener with a no-op to prevent automatic Android downloads. File and content access are off in the pinned manager. App policy also disables file URL privileges, automatic JavaScript windows, mixed content, geolocation, protected media, third-party cookies and WebView debugging. The inspected SSL handler cancels certificate errors. Release network policy disallows cleartext even though the input parser recognizes HTTP. Debug development exceptions do not belong in release.
- **Scripts and windows.** Websites need JavaScript and persistent storage. No app onMessage handler exposes privileged actions. Cosmetic injection builds app-owned styling from restricted selectors. Popup review validates HTTP(S), shows the destination and asks before opening externally. Android may route links to another app. Check downloads, redirects, popup review, file chooser behaviour and debugging on device.
- **Catalogs.** Preview and refresh are explicit. The source validator requires a public HTTPS DNS name. Native OkHttp uses direct connections, rejects redirects and non-public DNS answers, and limits time and payload. Parser limits are 512 KiB and 500 games with stable unique IDs and normalized URLs. Cached snapshots are revalidated. Artwork stays local. This private-network protection applies to catalog retrieval. Game destinations and arbitrary website requests do not have the same DNS restrictions. A valid catalog does not establish site safety.
- **Filter subscriptions.** Only configured feeds are fetched on a dedicated client without automatic redirects. Bounded downloads, validation and cached fallback protect against malformed updates. Rules do not supply executable scripts. Filtering is optional and incomplete.
- **Storage.** SQLite values are bound. Bulk SQL builds placeholder lists with fixed operation choices. Schema 6 stays unchanged. The deferred offline backup engine limits input to 4 MiB and 2,000 games, validates data and versions, excludes sessions and uses transactional restore. Backup JSON is unencrypted. No file workflow was added.
- **Notifications.** Routes use local records, recognized actions and duplicate suppression. Stale disabled or empty digest responses are now ignored. A missing game cannot supply digest text. Confirmations use local schedules and Android channels. A scheduled notification can reveal a game title on the lock screen.

## Privacy and dependency evidence

No BrowShelf account, remote Library upload, analytics SDK integration or application telemetry call was found in reviewed source. This is a source review, without network capture. Local SQLite and WebView data persist. Opening a game sends its URL to the destination. Websites can contact other services, use cookies, request sign-in or run analytics. Catalog and filter providers see network requests. Clipboard copies and explicit browser handoffs can expose complete URLs outside BrowShelf.

Community reports use exact local matches to reviewed public names, fixed reason text and an optional approved HTTP status. Unknown addresses and private titles are omitted. Opening a draft transmits prefilled fields to GitHub before submission. Users must review anything they add.

A pattern scan of maintained source for private keys and common GitHub, AWS, Google and API token formats found no matches. This excludes generated output, Git history and local signing material. Inspect the actual release tree, history and artifact before publication. Both npm advisory requests failed DNS resolution. Offline Expo package compatibility passed with an offline warning. Neither check establishes absence of vulnerabilities. Review npm and Gradle dependencies against current advisories before release.

## Android evidence

Prebuild and source checks passed. Maintained Kotlin compiled directly against cached Android 37.0, React Native and WebView release classes. Gradle could not create a file-lock socket, including an offline IPv4 retry. No new APK was built.

Only the **previous** APK passed the binary audit. Its SHA-256 was `c66966d9c26583b9c08187b79048368eb3155a0217fbb8ca451c4852e0454f92`. It contained Hermes, was non-debuggable, excluded the checked dev launcher, menu and push components, and disabled backup and cleartext. Exports were MainActivity and the DUMP-protected AndroidX ProfileInstallReceiver. Permissions were INTERNET, ACCESS_NETWORK_STATE, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, VIBRATE and the app-specific dynamic receiver permission. The preview uses a development certificate. Never distribute it. Repeat manifest, certificate, component and runtime inspection on the actual candidate.
