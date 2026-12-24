<p align="center">
  <img src="assets/branding/icon.png" width="104" alt="BrowShelf controller and shelves">
</p>
<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/branding/wordmark-dark.svg">
    <img src="assets/branding/wordmark-light.svg" width="320" alt="BrowShelf">
  </picture>
</h1>
<p align="center"><strong>Your games. One shelf.</strong></p>
<p align="center">
  <a href="#download-and-install">Download</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="docs/guide.md">User guide</a> ·
  <a href="PRIVACY.md">Privacy</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

BrowShelf is an Android library for browser games. Save a puzzle you play every morning, discover a new game in a community catalog, or return to a favourite in a fullscreen player. Your shelf stays on your device. No BrowShelf account is required.

## Download and install

**v0.1.0 is awaiting a fresh signed build and final review.** Once published, open **Releases** on this GitHub repository and select **v0.1.0 → Assets**. See the [release notes and verification steps](docs/releases/v0.1.0.md).

| Requirement | v0.1.0 |
| --- | --- |
| Android | 7.0 or later (minimum API 24, target API 36) |
| CPU and OS | 64-bit ARM with `arm64-v8a` support only |
| Player | Android System WebView and an internet connection for most games |

1. Download `BrowShelf-v0.1.0-arm64-v8a.apk` and its `.sha256` file. The release also includes `BrowShelf-v0.1.0-arm64-v8a.licenses.txt`. Verify the hash before installing.
2. Open the APK on Android. If prompted, allow installation from the browser or file manager you used. Revoke that permission afterward.
3. Open **Library** to add a website or **Browse** to try a game. Allow notifications only if you want reminders.

> **Private preview users** · The development and production APKs share a package name and have different signing certificates. Android cannot install one over the other. Keep the preview on its device and use a second device for the release. Uninstalling erases local data. There is no in-app backup or restore screen in this version.

## What you can do

- **Organize your shelf** with a grid or list, categories, favourites and custom URLs. Choose a light, dark or system theme.
- **Play on the original site** with fullscreen controls and persistent sessions where supported. Games open in the integrated WebView. Choose **Open in browser** from the player menu or error screen if needed.
- **Plan a return visit** with daily or weekday reminders, snooze and an optional daily digest.
- **Control filtering** per game. Review pop-ups, hide selected elements, allow trusted hosts and inspect local network blocking counts. Filtering starts off and can break sites.

### Built-in catalog

Explore 14 bundled games offline by category, title or tag. Try a game before saving it. Offline discovery covers the listings and artwork. The games run on their publishers’ sites.

Featured games, saved links, reminders and community entries use the same player. Global blocking settings, per-game choices and domain allowlists apply. Website access rules still apply. See the [distribution review](docs/distribution-review.md) for unresolved provider questions.

### Community catalogs

In **Browse → Sources**, choose **Preview official catalog** or enter a direct HTTPS JSON URL. Previewing contacts the host. Review the author and destinations, then choose **Confirm and add source**. Search **Catalogs** and save selected games to your Library. Refresh manually when you want updates. Removing a source leaves saved games intact.

[Suggest a game or report a broken listing](https://github.com/nishantver1/browshelf-catalog/blob/main/CONTRIBUTING.md) · [Catalog format and trust model](docs/catalog-format.md)

## Screenshots

<table align="center">
  <tr>
    <td align="center" valign="top">
      <a href="docs/screenshots/library.jpg"><img src="docs/screenshots/library.jpg" width="240" alt="Saved games with category filters and favourite stars"></a><br>
      <strong>Library</strong><br>
      Find games by category
    </td>
    <td align="center" valign="top">
      <a href="docs/screenshots/browse.jpg"><img src="docs/screenshots/browse.jpg" width="240" alt="Catalog sources with a preview button and URL field"></a><br>
      <strong>Browse</strong><br>
      Preview a community catalog
    </td>
    <td align="center" valign="top">
      <a href="docs/screenshots/reminder.jpg"><img src="docs/screenshots/reminder.jpg" width="240" alt="Wordle reminder with daily, weekly and custom schedules"></a><br>
      <strong>Reminders</strong><br>
      Set a recurring reminder
    </td>
  </tr>
</table>

<table align="center">
  <tr>
    <td align="center" valign="top">
      <a href="docs/screenshots/contentblocking.jpg"><img src="docs/screenshots/contentblocking.jpg" width="240" alt="Controls for pop-ups, ads and trackers"></a><br>
      <strong>Content blocking</strong><br>
      Choose which filters to enable
    </td>
    <td align="center" valign="top">
      <a href="docs/screenshots/blockingstats.jpg"><img src="docs/screenshots/blockingstats.jpg" width="240" alt="Daily counts of blocked network requests"></a><br>
      <strong>Blocking statistics</strong><br>
      Review seven days of activity
    </td>
  </tr>
</table>

## How it works

BrowShelf uses strict TypeScript, React Native 0.88, Expo SDK 58, Expo Router and Hermes. Expo SQLite stores app data. React Native WebView, Expo Notifications and Kotlin integrations handle Android-specific work.

```mermaid
flowchart TD
    Routes[Expo Router screens] --> Library[Library and settings]
    Routes --> Browse[Browse and Sources]
    Routes --> Player[WebView player]
    Library --> DB[(Local SQLite)]
    Browse --> DB
    Browse --> Fetch[Kotlin downloader and manifest validation]
    Fetch --> Catalogs[HTTPS catalog hosts]
    Library --> Alerts[Android local notifications]
    Alerts --> Routes
    Player --> Web[Game websites]
    Player -->|User choice| Browser[External browser]
    Player --> Rules[Optional blocking policy]
    Rules --> DB
    Rules --> Lists[EasyList and EasyPrivacy]
```

Routes live in `src/app`, feature logic in `src/features` and persistence in `src/database`. Expo plugins integrate the code in `native/` during prebuild. The generated Android project stays out of Git.

## Local development

Use Node 24.3+ in the 24.x line, npm, JDK 17, Android SDK platform 37 and an emulator or USB-connected device. Follow the [Android setup guide](docs/android-development.md) for SDK paths and build tools.

```sh
npm ci
npm run android:prepare
npm run android
```

Use `npm run start:dev` to reconnect an installed development client to Metro. Rebuild after native changes. Expo Go lacks the custom downloader, network interception and full reminder integration. Production signing credentials are unnecessary for development.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for checks and issue routing and follow the [code of conduct](CODE_OF_CONDUCT.md). Small, reproducible bug reports are welcome. Please send game submissions to [browshelf-catalog](https://github.com/nishantver1/browshelf-catalog).

## Privacy and security

BrowShelf has no app analytics or cloud sync. Websites can track visits and keep cookies. Catalog hosts and enabled filter providers receive requests. Notifications may reveal game titles. Use HTTPS and review destinations before signing in. See [Privacy](PRIVACY.md) and [private security reporting](SECURITY.md).

## License and acknowledgements

Open **Settings → About → Third-party licenses** to search the bundled notices offline in the Android build. A copy accompanies the release APK.

BrowShelf’s original code and documentation use the [MIT License](LICENSE). Thanks to the Expo, React Native, WebView, SQLite and EasyList communities and everyone maintaining game listings. See [third-party notices](THIRD_PARTY_NOTICES.md) and the [changelog](CHANGELOG.md).

BrowShelf is an independent browser-game organizer. It is unaffiliated with the listed game providers. Games, trademarks and website content belong to their respective owners.
