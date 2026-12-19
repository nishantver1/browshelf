# BrowShelf development guidelines

BrowShelf is an Android-first browser game launcher. Follow [ROADMAP.md](ROADMAP.md), work within the current approved phase, and get approval before implementing features outside it. Phase 1 passed manual testing on a physical Android device. The user tested Phase 2 on physical Android and reported that it worked well. The user installed expo-sqlite and confirmed Phase 3 ran without errors on physical Android. Individual persistence checks were not separately reported. Phase 4 passed automated checks and awaits physical testing. Phase 5 Stage A awaits physical testing. Only Stage B1 development build preparation is approved. Stage B2 interception and later work require separate approval.

## Architecture and code

- Use a modular, feature-based architecture. Separate UI, business logic, database access, and platform integrations.
- Prefer simple, maintainable solutions over unnecessary abstractions. Keep components small and reusable.
- Enable strict TypeScript and avoid unnecessary `any` types. Use Zustand only where features need shared application state.
- Use parameterized SQL queries and versioned SQLite migrations.
- Verify compatible, stable dependency versions against official documentation before installation.
- Keep backend services, authentication, BrowShelf-served advertisements, analytics, and cloud storage out of the MVP.

## Privacy, security, and game content

- Validate all user input and remote catalog data. Restrict game URLs to HTTP and HTTPS, including when handling navigation and external browser handoffs.
- Treat remote websites and catalog entries as untrusted content. Treat catalogs as data and never execute arbitrary JavaScript from them.
- Keep privileged native functionality out of reach of untrusted websites.
- Preserve website sessions where supported without collecting user credentials.
- Load games from their original websites. Respect developers' terms and intellectual property. Never bypass access restrictions or paywalls.
- Never commit secrets, credentials, or generated build artifacts.

## Android development builds

Use [the local build guide](docs/android-development.md). Treat android/ as generated output. Keep durable changes in app config, plugins and maintained packages. Preserve Expo Go data. Report prebuild, bundling, compilation, installation and physical launch separately.

## Content blocking

- Make advertisement blocking optional. Support third-party tracker filtering, unwanted pop-up prevention, and per-game blocking preferences and allowlists. Provide a per-game off switch so users can retry a game that breaks.
- Stage A uses Expo Go-compatible pop-up controls and cosmetic filtering through CSS injection. Inject only app-controlled styling derived from validated selectors. Treat filter lists as untrusted data and never execute untrusted remote scripts or scriptlets.
- Stage B uses Kotlin integration in an Expo development build. Use Android WebView's `shouldInterceptRequest` where appropriate for network request filtering. The current Expo Go setup does not support full network-level ad blocking.
- Evaluate established filter lists and compatible engines for rule coverage, performance, Android compatibility, and licensing. Verify and comply with each list's license, including applicable attribution, redistribution, and update terms.
- Preserve site access controls. Never bypass paywalls or other website access restrictions through filtering.
- Verify game compatibility, allowlist behavior, and recovery with blocking disabled. Report Expo Go and native development build results separately.

## User experience and reminders

- Handle loading, empty, offline, and error states where applicable.
- Use accessible components with appropriate touch target sizes. Use the semantic tokens and theme hook in `src/theme/` for chrome and screen styling.
- Schedule reminders with native local notifications. Handle notification permissions, timezone changes, duplicate schedules, and deleted games.

## Phase closeout

- Run available linting, type checks, and tests after each implementation phase. Report unavailable or skipped checks and never claim untested functionality was verified.
- Distinguish emulator results from physical-device results.
- Update documentation when architecture or functionality changes. Explain important architectural decisions and their trade-offs.
- At the end of each phase, summarize changed files, test results, known limitations, and next steps.
