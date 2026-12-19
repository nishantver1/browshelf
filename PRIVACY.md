# BrowShelf privacy notice

Applies to the Android v0.1.0 production build. BrowShelf has no account service, cloud synchronization, app analytics or remote crash reporting. Third parties you contact have their own policies.

## On this device

SQLite holds saved titles and URLs, categories, favourites, preferences, schedules, catalog snapshots and aggregate network blocking counts. Counts include daily totals for up to 30 days, source totals and saved-game totals. They exclude the blocked URLs and page contents. **Reset statistics** clears counters. Deleting a saved game removes its schedule and game-specific counts. Combined totals remain.

WebView runs JavaScript and allows first-party cookies, cache and DOM storage. Third-party cookies are disabled. Sites can still use other tracking techniques and contact advertising or analytics services. WebView sessions may persist across games and after you remove a Library entry. Sign out on the website. An external browser maintains its own data.

Android backup is disabled for the app. Clearing app storage erases local app data, including the Library and WebView state. It cannot remove information held by websites or a separate browser. There is no user-facing restore tool in this release. The internal [backup format](docs/backup-format.md) is unencrypted.

## Player and offline information

Launching a game from Featured, your Library, a reminder or a community catalog loads the destination in WebView and can contact its provider immediately. The integrated player uses your global filtering preferences, game overrides and domain allowlists. Choosing **Open in browser** or confirming a new window passes the validated URL to Android. A browser or associated app may use a different account, cookie store, history and privacy policy. BrowShelf’s WebView restrictions, filters and counters do not apply there.

**Settings → About → Third-party licenses** reads bundled text on demand. Searching or reading notices needs no network request, storage permission or account.

## When information leaves the device

| Action | Who receives what |
| --- | --- |
| Play or follow a link | The website receives the requested address, IP address, browser details and applicable cookies. Sites may load third-party resources and collect information you enter. |
| Preview or refresh a catalog | The HTTPS host sees the network request, including the requested path and IP address, even if you discard the preview. The downloader does not send Library records or WebView cookies. Opening Sources alone does not fetch catalogs. |
| Select EasyList or EasyPrivacy | The list host receives HTTPS requests and may receive cache validators. Selecting a list can fetch it even with blocking off. Selected feeds are checked manually or when due every four days while active. Rules are processed locally. |
| Open in a browser or copy a URL | The receiving app or clipboard can see the complete address, including sensitive parameters. |
| Open a community report | The reviewed draft goes to GitHub through an external URL that can enter browser history. It may include a public game name, reason and optional HTTP status. Submission is separate and public. |

Disable a source to hide its cached games or remove it to delete its snapshot. Saved games remain. Deselect subscriptions to stop future list checks. See [filter attribution](THIRD_PARTY_NOTICES.md).

## Notifications

Reminders and the digest use local Android scheduling without a push account. A game title or schedule may be visible on the lock screen or connected devices. Disable reminders in Settings or restrict notification previews in Android. System settings can delay or suppress alerts.

For a privacy concern, follow [private reporting guidance](SECURITY.md). Keep personal URLs, identifiers and device records out of public reports.
