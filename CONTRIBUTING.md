# Contributing to BrowShelf

- **Suggest a game, fix a listing or report one site's WebView compatibility** in [browshelf-catalog](https://github.com/nishantver1/browshelf-catalog/blob/main/CONTRIBUTING.md). No code change is needed to suggest a game.
- **Report an app bug or propose an improvement** using this repository's issue templates. Search existing issues first. Describe what you wanted to accomplish.
- **Report security or privacy concerns** through [SECURITY.md](SECURITY.md). Remove personal URLs, device IDs, accounts, notifications, secrets and raw logs from public posts.

## Make a change

1. Read the [code of conduct](CODE_OF_CONDUCT.md), [roadmap](ROADMAP.md) and [development guidelines](AGENTS.md). Discuss substantial changes first.
2. Fork the repository, create a topic branch and follow [local setup](README.md#local-development). Use a disposable test profile. No release credentials are needed.
3. Keep changes focused. Use strict TypeScript, parameterized SQLite queries and versioned migrations. Place durable Android changes in plugins or native sources. Keep generated projects, dependencies, APKs and signing material out of Git.
4. Add a regression test when possible. Document changes in user-visible behavior. Supply original work you can license under MIT and identify third-party sources and license requirements.
5. Open a pull request with the problem, approach, test results, gaps and any privacy or migration impact. Distinguish emulator checks from physical-device results. Use [safe captures](docs/screenshots/README.md) for UI changes.

## Checks

Use Python 3 with Pillow and WebP support for branding checks. The Kotlin suite uses JDK 17 and the wrapper's cached Gradle distribution. Initialize it after prebuild on a fresh checkout.

```sh
npm ci
npm run typecheck
npm run lint
npm run format:check
npm test
npm run brand:check
npm run android:prepare
npm run brand:check -- --android
(cd android && ./gradlew --version)
bash scripts/test-network.sh
python3 scripts/test-clean-react-release.py
npm run android:release:test
```

The release tests use fixtures and skip the optional real-preview case when that private APK is absent. Never upload a private preview or production key to run CI. See [the user guide](docs/guide.md) for manual filtering scenarios.
