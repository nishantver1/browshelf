# BrowShelf roadmap

Major launch features are implemented. Phase 10.1B release infrastructure is implemented in source. Android and distribution gates remain open.

## Phase 0 — Planning and documentation

**Objectives** — Agree on the project scope, architecture, and implementation order.

**Dependencies** — Project brief and access to the project root.

**Tasks**

- Document development rules in AGENTS.md and the project overview in README.md.
- Define MVP milestones and separate future work in ROADMAP.md.

**Acceptance criteria** — The three root documents cover the brief, label application features as planned, and define the scope of production implementation.

**Completion checklist**

- [x] Create and review the three documentation files.

## Phase 0.5 — Initial WebView proof of concept (completed)

**Objectives** — Check whether BrowShelf can play a browser game inside its WebView on Android using Expo Go.

**Dependencies** — Expo Go and a physical Android device.

**Tasks**

- Run the minimal Expo WebView proof of concept on a physical Android device.
- Manually check in-app gameplay.

**Acceptance criteria** — In-app gameplay works on a physical Android device in Expo Go.

**Completion checklist**

- [x] Manually confirmed in-app gameplay on a physical Android device using Expo Go.

## Phase 1 — Project initialization (completed)

**Objectives** — Establish a reproducible Android development environment.

**Dependencies** — Completed Phase 0.5, official dependency compatibility documentation, and an Android development environment.

**Tasks**

- Keep the existing Expo SDK, verify compatible dependencies, and retain strict TypeScript.
- Set application metadata and configure Expo Router with Library, Browse, and Settings tabs and a separate player route.
- Move the existing WebView behavior into the player feature and keep the launch controls in Library.
- Configure ESLint, Prettier, type checks, and Jest. Document the local setup.

**Acceptance criteria** — A clean checkout can follow the documented setup, launch on Android, navigate between tabs, open and exit the WebView player, and pass lint, formatting, type checks, and a smoke test.

**Completion checklist**

- [x] Verify versions and record the setup.
- [x] Run lint, formatting, strict type checks, URL validation tests, and Android bundle export.
- [x] Record all nine manual checks passing on a physical Android device, including navigation, Wordle, Krillion, custom URLs, player controls, and session persistence.

## Phase 2 — UI and design system

**Objectives** — Establish the library-oriented interface and shared visual components.

**Dependencies** — Phase 1 routing and tooling.

**Tasks**

- Build Library with an in-memory shelf, local search and filtering, sorting, favourite controls, and a validated add-game form.
- Build Browse with bundled featured games and Settings with working appearance and layout preferences.
- Add semantic theme tokens, dark, light and system appearance, grid and list layouts, and styled Android system bars.
- Polish the separate WebView player toolbar and its loading and error states.

**Acceptance criteria** — Users can navigate the three screens, switch library layouts, and preview all themes. System mode follows the device setting. Interactive controls have accessible labels and appropriate touch targets.

**Completion checklist**

- [x] Implement the screens, design system, reusable controls, and player styling.
- [x] Run lint, formatting, strict type checks, Jest, Expo compatibility checks, and Android bundle export.
- [x] Record the user's general confirmation after manually testing Phase 2 on a physical Android device. Individual scenarios such as TalkBack, font scaling, safe areas and error recovery were not separately confirmed.

## Phase 3 — Local game library

**Objectives** — Make the library usable with durable local data.

**Dependencies** — Phase 1 app structure and Phase 2 library UI.

**Tasks**

- Define the SQLite schema and add versioned migrations.
- Implement game creation, reading, editing, and deletion with parameterized queries and validated custom URLs.
- Connect covers, titles, categories, and favourites to both library layouts.

**Acceptance criteria** — Library changes survive app restart. Only HTTP and HTTPS URLs are accepted. A supported schema upgrade preserves existing entries.

**Completion checklist**

- [x] Implement SQLite storage, shared library actions, themed management controls and persistent theme and layout.
- [x] Exercise CRUD, duplicate and invalid input handling, rollback, settings and restart persistence on temporary Node SQLite files. Version 1 is the first schema. Future version upgrades still need their own tests.
- [x] Verify installed expo-sqlite 58.0.19 and await-lock 2.2.2 against lock metadata and cached npm archives. Record SHA-512 hashes. Expo's offline compatibility check, TypeScript, ESLint, Prettier after formatting app.json, 23 Jest tests and Android export passed.
- [x] Record the user's successful installation and error-free launch on physical Android. Individual persistence scenarios were not separately confirmed.

**Physical Android checklist** (individual results pending)

- [ ] Record Android and Expo Go versions. On a fresh test installation verify both featured games, covers, categories and launch URLs. Restart twice and check for duplicates.
- [ ] Add from Library and Browse, including Add and play. Edit name, category and URL in both layouts. Check shared featured details, search, sort, filters, favourites and play after a force-stop and reopen.
- [ ] Reject blank fields, credentials, unsafe schemes and equivalent URLs on add and edit. Launch distinct query and fragment variants and check the intended pages.
- [ ] Cancel deletion, confirm deletion, empty the shelf, restart and explicitly re-add a featured game. Check that sessions survive where the site supports them.
- [ ] Restart with Light, Dark and System and both layouts. Check startup colours, system appearance changes and temporary search reset.
- [ ] Check TalkBack labels, large fonts, keyboard, safe areas, Android Back, player navigation, offline retry and browser handoff.
- [ ] On a disposable test setup, simulate storage failure and verify retry preserves the library.

## Phase 4 — Production WebView game engine

**Objectives** — Play games from their original websites in a fullscreen player.

**Dependencies** — Phase 3 library and React Native WebView integration.

**Tasks**

- Build the fullscreen player and navigation controls.
- Configure secure navigation, session persistence where supported, and isolation from privileged native functionality.
- Implement external browser fallback and test representative websites.

**Acceptance criteria** — Compatible games launch from the library and support back navigation and exit. Supported sessions survive reopening. Incompatible HTTP or HTTPS sites can open externally, and disallowed URL schemes are blocked.

**Completion checklist**

- [x] Implement the compact player, distraction-free mode, history, retry, browser and copy actions.
- [x] Add version 2 player preferences and test a populated version 1 upgrade, rollback and reopening with Node SQLite.
- [x] Review WebView configuration and Android permission limitations. See README for Expo Go differences.
- [x] Run strict TypeScript, ESLint, Prettier, 47 Jest tests, Expo's offline SDK 58 compatibility check and Android export. No Phase 4 emulator or device results yet.

**Phase 4 physical Android checklist**

- [ ] Record Android, Android System WebView and Expo Go versions. Upgrade in place and verify existing games, deleted defaults, favourites, last-played values where inspectable and settings survive.
- [ ] Launch Wordle, Krillion and a custom game. Record compatibility, redirects, hostname changes and third-party login limitations. Check sessions and progress after closing and reopening.
- [ ] Toggle fullscreen repeatedly during gameplay without a reload. Check restore, hardware Back, forward, refresh, return to game start, explicit exit and restored app chrome.
- [ ] Save different browser and fullscreen defaults for two games. Reopen after a force-stop and check user agent separately from site layout.
- [ ] Copy a URL with query and fragment, open it externally by tapping the action and check browser failure handling where possible.
- [ ] Verify unsupported schemes, invalid redirects and new windows never automatically launch apps. Check certificate failures stay blocked. Review Expo Go permission grants before testing.
- [ ] Exercise offline, DNS, HTTP errors, timeout, interrupted loading and renderer recovery where reproducible. Check manual retry and absence of automatic loops.
- [ ] Check TalkBack, large text, safe areas, small screens, both themes and rotation. Record any failures or untested cases.
- [x] Obtain approval for Phase 5 Stage A only. Phase 4 manual checks remain open.

## Phase 5 — Content blocking

**Objectives** — Give players optional advertisement blocking, third-party tracker filtering, and unwanted pop-up prevention while preserving game compatibility and user control.

**Dependencies** — Phase 3 game records and Phase 4 production WebView. Stage A uses Expo Go. Stage B requires Kotlin integration and an Android Expo development build.

**Tasks**

- **Stage A — Cosmetic filtering and pop-up controls.** Inject app-controlled CSS from validated selectors and prevent unwanted pop-ups. Add per-game preferences and allowlists, including an off switch for games that break. Verify this stage in Expo Go.
- **Stage B — Native request filtering.** Investigate established filter lists and compatible engines. Evaluate rule coverage, performance, and license obligations before adoption. Integrate filtering for matched ads and third-party trackers in Kotlin using Android WebView's `shouldInterceptRequest` where appropriate. Apply per-game preferences and allowlists to request filtering.
- Respect filter-list licenses, including applicable attribution and redistribution terms. Treat rules as data, reject untrusted remote scripts and scriptlets, and preserve paywalls and other website access restrictions.

**Acceptance criteria** — In Expo Go, cosmetic rules hide matched elements, unwanted pop-ups are prevented, and per-game exceptions and disabling work. Full network-level ad blocking is unsupported in the current Expo Go setup. In an Android development build, covered ad and tracker requests are filtered when enabled, allowlisted requests pass, and disabling blocking lets users retry an affected game. Document interception coverage, compatibility findings, and licensing decisions.

**Completion checklist**

- [x] Implement Stage A opt-in switches, per-game overrides, cosmetic exemptions, local styles and explicit link review. Add transactional migration 3.
- [x] Document original selector authorship and licensing in README. No external lists or engine were incorporated.
- [x] Run TypeScript, ESLint, Prettier, 74 Jest tests including the original 47, the offline SDK compatibility check and Android bundle export. JavaScript tests use jsdom and mocked Android handoff. Migration tests use Node SQLite. No Android runtime checks were performed for Stage A.

**Stage A physical Android checklist** (pending)

- [ ] Record Android, Expo Go and System WebView versions. Upgrade an existing library in place. Verify games, favourites, theme, layout and player defaults remain intact and blocking starts off.
- [ ] Open the local HTML fixture described in README. Enable cosmetic filtering, check each mock ad and confirm the Play button, score, game area and unrelated elements remain visible. Check reload and history navigation.
- [ ] Test global switches and all three overrides across two games and a force-stop. Turn filtering off during gameplay and check that controls and progress survive without a forced reload.
- [ ] Add and remove exact and wildcard entries. Check the apex, a descendant, a similarly named unrelated host and a redirect to an allowed host. Confirm the menu reflects each final hostname.
- [ ] Test the fixture's new-window link with both pop-up settings. Check suppression, manual review, cancel, explicit handoff and rejection of unsupported schemes. Test ordinary links and a representative login flow.
- [ ] Verify Wordle, Krillion, a custom game, sessions, fullscreen, TalkBack, large fonts, safe areas and both themes. Record site-specific issues.

**Stage B1 — Native Android development foundation**

- [x] Inspect CachyOS and the installed SDK 58 / React Native 0.88.2 toolchain. Document [local setup, security and the WebView decision](docs/android-development.md).
- [x] Generate Android without a clean reset. Repeat prebuild with and without a LAN address, validate source permissions and debug-only local cleartext exceptions. Keep generated output ignored.
- [x] Run TypeScript, ESLint, Prettier, 74 Jest tests, offline Expo dependency checks for installed packages and Android JavaScript export.
- [x] Developer reports a working development build installed over wireless ADB, inspected debug permissions and working persistence, WebView, cosmetic filtering and pop-up controls.
- [ ] Recheck Light, Dark and System appearance on device.

**Stage B2 — Native filtering** (approved)

- [x] Extend the pinned Fabric manager and WebView client, retain upstream navigation and SSL handling, and regenerate via a non-clean Expo plugin.
- [x] Implement opt-in network filtering with local test hosts, per-game overrides, site and resource exemptions, JVM concurrency tests and a [debug fixture](docs/android-development.md#local-network-fixture).
- [x] Developer reports a successful B2 Android debug build and visible Krillion ads with Network Blocking off, disappearing when enabled. A black ad container remained.
- [ ] Confirm interception and recovery on a physical device. Check main-frame navigation, redirects, overrides, allowlists, sessions, cosmetic rules, pop-ups and themes.

**Stage B3 — Optional filter lists**

- [x] Review official EasyList and EasyPrivacy sources, attribution and redistribution terms. Document the [supported subset](docs/android-development.md#stage-b3-filter-lists).
- [x] Add opt-in list settings, custom domain blocks, Kotlin indexes, exception handling, guarded cosmetic slots, manual updates and foreground refresh with persistent fallback.
- [x] Exercise synthetic lists, interrupted updates, offline restart, concurrency, matching performance and B2 fixture decisions in JVM tests. Verify TypeScript, Jest, source generation and standalone Kotlin compilation.
- [x] Developer confirmed both lists downloaded and cached on Android. EasyList reported 57,797 supported, 23,701 skipped and 104 invalid entries. EasyPrivacy reported 48,098 supported, 8,959 skipped and 13 invalid. The empty Krillion banner is no longer visible. No specific selector is credited.
- [ ] Verify conditional refresh, restart, offline fallback, exceptions, appearance modes and the controlled fixture on the current APK.

**Stage B4 — Content blocking statistics, performance and reliability**

- [x] Add one-count-per-response native counters, player sessions, source attribution, transactional SQLite migration 4, acknowledged batches, 30-day daily retention and confirmed reset.
- [x] Add a toolbar shortcut and statistics screen. Review matcher costs, cache recovery, list scheduling, navigation races and older client behavior.
- [x] Test concurrent players and rule changes, retry and rollback, resets, deletion and local dates. Compare desktop JVM timings with synthetic lists sized to the reported Android counts.
- [ ] Build and inspect the B4 APK locally. Follow [Android verification](docs/android-development.md#stage-b4-statistics-and-performance) for the controlled server test, session isolation, restart, reset, permissions, performance and themes.

**Stage B4.5 — Curated built-in catalog** (implemented, device checks pending)

- [x] Bundle the [14-game catalog](README.md#built-in-catalog) with stable IDs, daily, mixed and unlimited modes, original local covers and accessible labels. Preserve the two existing covers and initial Library seeds.
- [x] Add searchable collections, category filters, details, direct play and explicit saving with normalized URL matching. Keep serializable metadata separate from local art for future validated community JSON.
- [ ] Check Android layouts, TalkBack, offline discovery, existing Library upgrades and remove/re-add behavior.
- [ ] Verify all destinations and redirects in WebView, especially the three unverified New York Times URLs and JavaScript-only pages. Record graphics and sign-in limitations and test external handoff without bypassing restrictions.

## Phase 6 — Reminder system

**Status** — SQLite v5, Library and Settings controls, local scheduling, snooze, response routing and opt-in digest implemented in source. Automated SQL and simulated scheduler tests cover upgrades and recovery. Device testing confirmed delivery with silent and minimized alerts. Phase 6.1 adds versioned channels, message styles and clock preferences. The developer confirmed the Phase 6.1 fixes work on a physical Android device. See [Android verification](docs/android-development.md#phase-6-local-reminders).

**Objectives** — Deliver per-game reminders through native Android notifications.

**Dependencies** — Phase 1 routing, Phase 3 game IDs, Phase 4 player, and a physical Android device.

**Tasks**

- Handle notification permissions, local per-game daily and weekly reminders, custom selected-day schedules, snooze and an optional daily digest.
- Deep link notification taps to the associated game.
- Update or cancel reminders on edits and game deletion, prevent duplicate schedules, and handle timezone changes.
- Test delivery and notification taps on a physical device.

**Acceptance criteria** — Both schedules deliver on a physical device. Tapping a reminder opens the correct game, including from a cold start. Permission denial is handled, and editing, deletion, or timezone changes leave no stale or duplicate schedules.

**Completion checklist**

- [ ] Verify permissions, recurrence, cancellation, and updates.
- [ ] Check deep links and timezone changes.
- [ ] Report physical-device results with Android version.

### Phase 6.2 — Standalone Android preview

- [x] Prepare a non-debuggable release variant with existing local signing identity, release manifest overlay and embedded production bundle workflow.
- [x] Check development APK signature and package against the workspace key. Add signed APK audit and [upgrade checklist](docs/android-development.md#phase-62-standalone-preview).
- [ ] Complete Gradle assembly outside the sandbox and inspect the signed binary, permissions, exports, size and ABIs.
- [ ] Compare installed certificate, update in place and confirm data retention, native features, scheduling and notification routing without Metro on a physical device.

## Phase 7 — Remote community-maintained JSON catalogs

### Phase 7.1 — Community catalog engine

- [x] Define [schema 1](docs/catalog-format.md), bounded validation, protected Android transport and manual conditional refresh.
- [x] Add transactional SQLite migration 6, last valid snapshots, source management and explicit Library saves.
- [x] Exercise local fixtures, cache recovery, rollback, cancellation and Library isolation in automated tests.
- [ ] Verify the rebuilt Android client on device, including transport and the in-place schema upgrade.

### Phase 7.2 — Community catalog management

- [x] Keep Featured offline and add Catalogs and Sources within Browse using the existing theme and navigation.
- [x] Preview before confirmation, manage installed sources, support manual refresh and cancellation, and cap total cache use.
- [x] Search and filter enabled catalogs, attribute entries, show saved status and support individual and reviewed bulk additions with local artwork.
- [x] Test source actions, error recovery, duplicate protection, limits and Library isolation with rendered components, simulated transport and Node SQLite.
- [ ] Complete [standalone device acceptance](docs/android-development.md#phase-72-community-catalog-management) using an authorized HTTPS test source.

### Phase 7.3 — Official catalog and WebView compatibility

The developer reported initial Phase 7.2 success on physical Android. Detailed regression checks remain open.

- [x] Prepare 56 destinations in 11 categories, a separate metadata repository, validation workflow and [release checklist](docs/official-catalog.md).
- [x] Test the production parser, SQLite installation and preservation, filters, document versus resource failures and explicit recovery actions.
- [x] Trace the reported TimeGuessr 503 through the Android WebView and blocker. Add limited debug diagnostics and a [reproduction plan](docs/android-development.md#phase-73-webview-recovery-and-timeguessr).
- [ ] Verify the rebuilt APK on physical Android and isolate the 503. Confirm sessions and existing app data after updating in place.
- [x] Publish the official catalog on GitHub and validate the retrieved JSON against the production parser.

### Phase 7.4 — Community contributions and game reporting

- [x] Check the official source on explicit preview. Require direct HTTP 200, production validation and the expected ID before recommending. Confirm installation separately.
- [x] Offer suggestions and reports in Settings, community game details, player options and error recovery. Preview public fields and opt in to HTTP status before handoff.
- [x] Prepare catalog issue and pull request templates, review guidelines and versioning instructions.
- [ ] Verify numeric HTTP status independently on a connected workstation and run the [device checklist](docs/android-development.md#phase-74-community-contributions).
- [ ] Review and merge the catalog contribution files, then check GitHub’s issue chooser and draft links.

### Overall Phase 7 scope

**Objectives** — Enable discovery through community-maintained catalogs.

**Dependencies** — Phase 2 Browse screen and Phase 3 library and URL validation.

**Tasks**

- Define a versioned JSON manifest schema and implement remote fetching and validation.
- Build search and filtering, and cache the last successfully validated catalog for offline use.
- Document how contributors submit entries and how maintainers review them.

**Acceptance criteria** — Valid entries can be searched, filtered, and added to the library. Invalid data is rejected, and a failed refresh preserves the last valid cache. Catalog entries are handled as data only.

**Completion checklist**

- [x] Exercise valid, invalid, and unavailable manifests in automated tests.
- [x] Verify search, filtering, and offline cache behavior in automated tests.
- [ ] Publish the catalog contribution workflow.

## Phase 8 — Library preservation and catalog expansion

Prioritize public release readiness, security checks and Android testing over additional features. Keep manual completion tracking and local date rollover checks on the backlog.

### Phase 8.1 — Backup and restore engine

- [x] Document [versioned .browshelf JSON](docs/backup-format.md), selective export, sensitive data exclusions and limits.
- [x] Generate validated offline snapshots on the serialized Library database queue.
- [x] Preview deterministic merge and confirmed, selective replacement. Protect unrelated dependent records and roll back failed transactions.
- [x] Reconcile local notifications after commit and restore catalog subscriptions without downloading content.
- [x] Exercise version rejection, input limits, game ID remapping, digest relationships, counters, source identity and interruption recovery with isolated automated tests.
- [ ] Verify Android notification reconciliation and in-place data preservation on a physical device when the file workflow is available.

### Phase 8.2 — Anime Catalog Expansion

- [x] Review 21 candidates and document accepted destinations, modes and exclusions in the catalog repository.
- [x] Preserve 56 entries and add 15 Anime games to catalog 1.1.0. Keep Featured and existing libraries unchanged.
- [x] Support Anime filtering and local fallback artwork. Synchronize the test fixture and public reporting lookup.
- [ ] Follow the [publication checklist](docs/official-catalog.md) and check portrait play, audio and refresh on Android.

### Phase 8.3 — Bulk library management

Implemented as the final major feature addition before release preparation. Phase 9 remains pending.

- [x] Add accessible grid and list selection, filtered select-all, deselection and focused Android Back handling.
- [x] Apply favourites, categories and existing reminder changes through the serialized Library queue. Report skipped schedules and notification failures.
- [x] Confirm deletion, preserve overall statistics and reconcile notifications after commit.
- [x] Exercise selection, repeated submissions, SQLite rollback, scheduling and aggregate preservation in isolated tests.
- [ ] Verify long presses, Back, TalkBack, small screens, themes and notification cancellation in the standalone Android preview using disposable games.

### Deferred until after the first public release — Backup and restore UI

Retain the Phase 8.1 engine and regression suite. Postpone Settings screens, document picking, file sharing and interactive restore confirmation. Verify file round trips, invalid restore rollback and reminder consistency on Android when the workflow is available.

## Phase 9 — Security, performance and testing

**Objectives** — Verify MVP behavior, accessibility, and security before release.

**Dependencies** — Phases 1–8, representative Android devices, and emulators.

**Tasks**

- Add unit and integration coverage for critical workflows.
- Profile library, player, and catalog performance and address identified bottlenecks.
- Review WebView isolation, URL handling, and catalog and backup validation.
- Review accessibility and Android compatibility.

**Acceptance criteria** — Lint, type checks, and automated tests pass. Release-blocking findings are resolved, and the supported Android test matrix and known limitations are documented.

**Completion checklist**

- [x] Run automated desktop checks and record results.
- [ ] Complete performance, security, and accessibility reviews.
- [ ] Report emulator and physical-device compatibility separately.

### Phase 9.1 — Release readiness, UI, accessibility, security and performance

- [x] Review all screen families, improve touch targets, text contrast, motion handling, error announcements and busy states.
- [x] Harden external routing and WebView navigation, review privacy and document the [security findings](docs/security-audit.md).
- [x] Measure Library operations and JVM filtering, reduce selection re-renders and reminder scans, and record [desktop results](docs/performance-audit.md).
- [x] Pass 232 Jest tests, five catalog tests, static checks, Kotlin checks, Android source preparation and production Hermes export.
- [ ] Resolve the [release blockers](docs/release-checklist.md), audit the rebuilt APK and complete Android runtime tests before public distribution.

### Phase 9.2 — Android APK size optimization

- [x] Measure universal and isolated ABI payloads, review dependency exposure and record [build options and evidence](docs/apk-size.md).
- [x] Add ARM64, ARMv7, x86, x86_64 and universal preview selection, exact ABI audits, native bridge keep rules and an unshrunk fallback.
- [x] Verify pixel-identical WebP covers, production Hermes export and desktop regressions.
- [ ] Build all targets with Gradle on the workstation and compare ARM64 with the unshrunk build. Verify standalone updates, assets, native modules and user data on Android before considering resource shrinking.

## Phase 10 — Public open-source release

**Objectives** — Publish a public Android beta and document how to install and contribute.

**Dependencies** — Phase 9 acceptance, a confirmed project license, Android signing credentials, and authorization to publish.

**Tasks**

- Set up GitHub Actions for checks and signed Android APK builds.
- Write release and installation documentation, contribution guidelines, and issue templates.
- Verify the release APK and publish the public beta.

**Acceptance criteria** — CI passes, a signed APK installs and launches on a supported Android device, and the public beta includes installation instructions and known limitations.

**Completion checklist**

- [ ] Validate CI, signing, and APK installation.
- [ ] Review license, release documentation, contribution guidelines, and issue templates.
- [ ] Confirm the public beta and APK are available.

### Phase 10.1A — Final branding and Android app identity

- [x] Draw original lettering and generate [light, dark, inline, launcher and GitHub assets](docs/branding.md).
- [x] Configure the legacy, adaptive and monochrome launcher. Use the full native wordmark before Android 12 and the controller-and-shelves symbol on Android 12+ with system day/night colours.
- [x] Keep Library navigation and tagline intact and add the themed wordmark to Settings → About.
- [x] Clear only generated React release resources before preview bundling and test repeated cleanup and symlink rejection.
- [x] Verify desktop regressions, Android prebuild, resource compilation, isolated branding resource linking and production Hermes export.
- [ ] Rebuild the branded ARM64 preview twice, audit the fresh artifact and verify launcher masks, cold starts, TalkBack and in-place data preservation on Android.

### Phase 10.1B — Production signing and release builds

- [x] Prepare alpha 0.1.0 (code 2) and verify version metadata during prebuild and APK inspection.
- [x] Separate private previews from [local production signing](docs/release-signing.md), versioned ABI builds, pinned audits and SHA-256 checksums.
- [x] Exercise failure paths and a simulated production audit without generating a distribution key.
- [ ] Maintainer creates and backs up the permanent key, independently verifies its fingerprint and audits fresh signed builds.
- [ ] Confirm release installation and offline launch on a separate Android device. Preserve the current preview and complete the release gates before publication.

### Phase 10.1C — Public release preparation

- [x] Prepare the public README, user guide, MIT license, privacy and security policies, notices, contribution templates and unsigned CI checks.
- [x] Audit the developer-tested production ARM64 APK and record [v0.1.0 installation and verification](docs/releases/v0.1.0.md).
- [ ] Complete [release review](docs/release-checklist.md), capture real Android screenshots and verify hosted CI before publication.

### Phase 10.1D — Final release clearance

- [x] Accept the scoped SDK 58 tooling risk, replace the two legacy covers and add the offline notices and companion audit.
- [x] Use the integrated player across bundled and community games, retaining optional browser recovery and existing security controls.
- [ ] Rebuild, sign, audit and test the replacement APK. Finish the outstanding rights review.

- [x] Review npm exposure, production Hermes maps, native and transitive licenses, asset provenance, website terms and the proposed public files.
- [ ] Resolve the [remaining distribution decisions](docs/release-checklist.md) before authorizing publication.

## Future work outside the MVP

- Automatic score detection where technically feasible and permitted by game developers.
- Optional cloud synchronization.
- Desktop support.
- Advanced extensions.
