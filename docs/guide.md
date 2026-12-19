# Using BrowShelf

## Built-in catalog

Browse works offline, including search and artwork. Playing usually requires connectivity. Collections show each title once across Featured games, Daily puzzles, Geography and Casual and creative. Choose **All games** for an alphabetical list. Search by title, description or tag and narrow by category. The **Daily puzzles** filter includes mixed games across all collections.

| Primary gameplay | Built-in destinations |
| --- | --- |
| Daily | [Wordle](https://www.nytimes.com/games/wordle/index.html), [Connections](https://www.nytimes.com/games/connections), [Strands](https://www.nytimes.com/games/strands), [Globle](https://globle-game.com/), [Framed](https://framed.wtf/) |
| Mixed (daily and other modes) | [Krillion](https://krillion.io/), [Contexto](https://contexto.me/), [Quordle](https://www.merriam-webster.com/games/quordle/), [Worldle](https://worldle.teuteuf.fr/), [Travle](https://travle.earth/), [TimeGuessr](https://timeguessr.com/), [Sudoku](https://sudoku.com/) |
| Unlimited | [2048](https://play2048.co/), [Infinite Craft](https://neal.fun/infinite-craft/) |

Tap a cover for the description, mode and destination hostname. Play opens the player without adding a game. Add to Library explicitly saves it. Browse reuses the saved record for a matching normalized URL, including renamed games and their player settings. Removing a saved game leaves the catalog intact. Adding it again creates a new Library record with default settings. Custom websites remain available.

The typed metadata in `src/features/catalog/catalog.ts` has stable catalog IDs independent of Library row identity. Bundled cover bindings and accessible labels accompany the metadata. See [starter cover provenance](distribution-review.md#artwork). Keep original artwork local in `assets/covers/` at 600 × 660, with no copied logos, screenshots or remote image requests. The two original covers remain unchanged. Community sources remain separate from the bundled catalog.

### Community catalogs

**Featured** keeps the 14 bundled games available offline. **Sources** manages optional third-party catalogs. **Catalogs** shows cached games from enabled sources. No source ships preinstalled. Downloads only run when requested.

1. In **Browse → Sources**, enter a direct HTTPS JSON address and choose **Preview catalog**. The provider sees the request even if you later discard the preview. Check the address, author, description and game count. HTTPS protects the connection but cannot establish whether you can trust an author or their games.
2. Choose **Confirm and add source** to store the preview on this device. You can install up to 12 sources with a combined 4 MiB of cached manifests. Disabled sources still count. The [format and security guide](catalog-format.md) explains the individual limits.
3. In **Catalogs**, search by title, description or tag and filter by category and source. Tap a game for its destination, source and **Add to Library**. Check boxes to select up to 25 distinct destinations, then review and confirm the group. Selection survives filtering within this section. A match by normalized URL shows **In Library** even after a rename. Saved games keep their own settings and URLs. Artwork uses bundled images or local icons.
4. In **Sources**, use the refresh icon or **Refresh all enabled**. A failed update keeps the previous snapshot and successful check time. Cancel stops pending downloads. Disable hides games while retaining the cache. Confirm removal to forget the source and its cache. Neither action deletes Library games.

Gameplay labels describe the curated modes and do not guarantee free access or a reset time. [Worldle](https://worldle.teuteuf.fr/) reserves its archive for Premium accounts. [TimeGuessr](https://timeguessr.com/termsofuse) and [Framed](https://framed.wtf/tos) may require sign-in for some features. The three New York Times links could not be checked during this stage. Contexto, Quordle, Globle and 2048 returned JavaScript shells. Even a reachable page can fail in Android WebView due to sign-in, graphics support or site policies. Use **More options → Open in browser** when needed and respect site access restrictions.

Catalog games never enable notifications automatically. Save a game before setting a reminder.

### Official catalog and community reporting

The [community catalog](https://github.com/nishantver1/browshelf-catalog) changes independently of the app. The 14 Featured games stay bundled offline. In **Browse → Sources**, tap **Preview official catalog** for a live check. Only a direct HTTPS 200 with valid content and the expected ID earns the recommendation. Review the current name, author, description, version and count before installing. Startup and opening Sources make no catalog request. See [verification steps](official-catalog.md).

**Settings → Community** offers game suggestions, broken game and WebView reports, contribution guidelines and the GitHub project. Use **Report game** in community details or player options, or **Report WebView issue** on the recovery screen. Choose a reason and inspect the draft before opening GitHub. Only a reviewed public game name can be filled in automatically. An HTTP error code is optional and starts off. No game URL, private title, history, cookies, reminders or statistics are copied. Opening a draft sends its text in the external link and can leave it in browser history. Edit and submit separately on GitHub. See the [Android checklist](android-development.md#phase-74-community-contributions).

A document error shows its HTTP status and recovery choices, including **Retry**, **Open in browser** and **Content blocking and options**. If a site fails with filtering enabled, try the per-game **Always disable** option and retry manually. A previous TimeGuessr 503 remains unexplained. Use the optional browser fallback if the site cannot load in WebView. See the [investigation and device checks](android-development.md#phase-73-webview-recovery-and-timeguessr).

## Local backup engine

The [version 1 backup format](backup-format.md) supports selective offline snapshots, dry-run previews, merge and confirmed replacement. It includes Library games and preferences, reminders, theme and layout, blocking configuration, catalog subscriptions and optional aggregate statistics. The engine runs on the Library write queue. Backup and restore screens, file pickers and sharing are deferred until after the first public release.

**Backups are unencrypted.** Saved custom game URLs, linked addresses, titles and schedules may be private. Credentials, cookies, WebView sessions, history, downloaded lists, cache contents and OS notification identifiers are excluded. Query strings, fragments and known credential-bearing URL forms fail validation. Keep backup files private. A newly restored catalog needs a manual refresh before its games appear.

Run `npm test -- backup.test` to exercise this engine against isolated SQLite databases. No migration or new Android storage permission is required.

## Content blocking

**Blocking is opt-in.** In Settings → Content blocking, enable the master switch and select features. Cosmetic filtering hides page elements after loading. Pop-up controls manage new windows. Both start selected. **Network Blocking** starts off, including after an upgrade. It requires a rebuilt Android client and stops selected HTTP(S) subresources before they load. Expo Go supports only the first two features.

### Controls and precedence

1. A game starts with **Follow global settings**. In the player, open **More options → Content blocking**. **Always enable** and **Always disable** override the master switch for that game. The individual feature switches still apply. Unsaved featured games use a session-only override.
2. The domain allowlist takes priority even with Always enable. Allowed documents skip cosmetic and network filtering. An allowed resource host also skips network filtering on other sites. It leaves pop-up controls unchanged. The player uses the current main document hostname after redirects, while the override stays with the original game.
3. Enter an exact ASCII hostname such as `example.org`, or explicitly use `*.example.org` for descendants such as `a.b.example.org`. A wildcard excludes the base host. Neither entry matches `notexample.org`. Entries are lowercased, trimmed and stripped of one final dot. Use ASCII punycode for international names. URLs, ports, single labels and IP addresses are unsupported. Wildcards use DNS label boundaries without a public suffix list. Avoid wildcard entries for shared hosting domains.
4. If a site breaks, select **Always disable**. The app attempts to remove its stylesheet immediately without reloading. Network changes apply to future requests. To recover missing resources, refresh manually after saving progress. The menu reports the policy for the site, not confirmation that the page accepted the style.

### How it works

- `src/features/blocking/` separates settings, domain matching, effective policy, selectors, fixed scripts, new-window review and WebView events. SQLite migration 3 adds a constrained `games.blockingOverride` column defaulting to `global`. The existing settings table stores the switches, custom blocked domains and allowlist as one local JSON value. No browsing history or page contents are stored.
- The five literal CSS selectors in `selectors.ts` were written for BrowShelf. They target marked AdSense insertions, two specific advertising frame URL prefixes and two explicit advertisement markers. These bundled selectors are independent of the optional downloaded lists.
- A fixed bundled script installs one stylesheet per completed document. CSS covers matching elements added later. There is no polling, observer, website-to-app messaging or remote script download by the filter. Styles can flash before installation, fail under site security policies or miss content inside frames and shadow trees. The filter does not change scores or bypass site access controls.
- Android's new-window callback provides a URL without reliable gesture information. Automatic JavaScript windows remain disabled. The player holds at most one validated HTTP(S) destination for review. With pop-up blocking active, look under **More options → Review new window**. Otherwise a review button can appear below the page. Only explicit confirmation hands off the validated link to Android. Some multi-window login flows need the full game opened in an external browser.
- Stage B2 subclasses the pinned Android WebView manager and client. A per-view Kotlin snapshot checks exact hosts `pagead2.googlesyndication.com` and `googleads.g.doubleclick.net`, plus explicit descendants `*.googleads.g.doubleclick.net`. These hand-selected test rules apply regardless of first-party status. They never filter main-frame navigation. Redirect targets and service-worker traffic can escape interception. The bundled rules work offline. See the [Android guide](android-development.md#stage-b2-integration) for integration details, limitations and device checks.

### Optional EasyList and EasyPrivacy subscriptions

In Settings → Content blocking, choose **EasyList** for ads or **EasyPrivacy** for trackers. Both start off. Selecting a list authorizes a direct HTTPS download even with the master switch off. Network Blocking and cosmetic filtering still have separate feature switches. A game override changes whether those features run. List selections apply across games.

- **Update filter lists** checks the selected feeds immediately. The app checks for updates every four days while active. It shows the last successful check, including HTTP 304 responses, and counts of supported, skipped and invalid rules. Updates can fail independently. Previously validated copies remain usable offline.
- **Custom blocked domains** accepts up to 256 exact or explicit wildcard entries using the allowlist syntax above. These work without subscriptions. Main-frame navigation always passes through to the existing WebView policies. User allowlists override all blocks. Explicit custom blocks take priority over subscription exceptions. Supported exceptions take priority over downloaded and bundled network rules.
- Supported examples include `||ads.example^`, `||cdn.example/promo/*/slot.js`, `@@||ads.example/assets/ui/`, a single positive `$domain=game.example` option, `##.advertisement`, `game.example###ad-slot` and `game.example#@#.advertisement`. Downloaded selectors target only empty ad-marked slots. CSS follows dynamic content and is removed when disabled. A reserved or nested ad space can remain.
- This is a limited subset. Resource-type and third-party options, complex domain expressions, regex rules, redirects, scriptlets, procedural cosmetics and arbitrary CSS are unsupported. Unsupported exceptions can leave an otherwise matching block in effect. Use Always disable or the allowlist to recover. See the [syntax, limits and device checks](android-development.md#stage-b3-filter-lists).

**Sources and attribution.** [EasyList](https://easylist.to/easylist/easylist.txt) and [EasyPrivacy](https://easylist.to/easylist/easyprivacy.txt) are by [The EasyList authors](https://easylist.to/). The [official licence](https://easylist.to/pages/licence.html) offers GPL 3 or later or CC BY-SA 3.0 or later unless otherwise indicated. BrowShelf uses the [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) option. Subscription data is downloaded directly and compiled locally. No upstream list or compiled subset ships in the repository or APK. Anyone redistributing list material should preserve attribution, source, notices and the licence link, indicate changes and share adaptations under the same or a permitted compatible licence without additional restrictions. Check separate terms before using externally referenced material. Fixtures here are synthetic.

### Local blocking statistics

Open **Settings → Content blocking → Content Blocking Statistics** or tap the shield in the player toolbar. It shows the current site's network policy and this player session's count. Fullscreen hides it with the other controls. A new player launch starts at zero. Refreshes, redirects and returning to the original game keep the session. A repeat request that WebView actually blocks again adds one.

The screen shows total requests blocked since installation of B4 or the last reset, today, seven local calendar days, saved games and sources. One intercepted request contributes once, even with overlapping rules. Explicit custom rules take priority, then bundled rules, EasyList and EasyPrivacy. Subscription exceptions still override downloaded and bundled network rules. Counts describe network requests. They cannot establish the number of distinct ads, cosmetic removals or bytes saved. WebView cannot report all traffic.

SQLite migration 4 adds aggregate counters. Daily history covers today and the prior 29 days. Saved game counts disappear on game deletion, while source and day totals remain. Unsaved games only contribute to combined totals. No request addresses or page contents enter the statistics tables. **Reset statistics** asks for confirmation, clears all counts including active sessions and keeps preferences, lists and games. An abrupt process exit can lose unflushed increments.

### Local fixture

Run `bash scripts/test-network.sh` for offline JVM matcher and concurrency tests using the cached Gradle distribution. Follow the [local network fixture procedure](android-development.md#local-network-fixture) to compare requests reaching a loopback server in a debug build.

Run `npm test` for the offline jsdom check of `fixtures/blocking.html`. The test evaluates only the bundled scripts, exercises repeated installation, inserts an ad later and restores the page. To manually exercise the same fixture on Android, serve only the fixtures directory on a trusted local network with `python3 -m http.server 8080 --directory fixtures`. Open the computer's LAN address at port 8080 with path `/blocking.html` as a custom game if the device permits local HTTP. Stop the server after testing. The fixture's content security policy prevents the mock iframe URLs from loading.

## Local reminders

Use a saved game's menu or **Settings → Reminders** in a rebuilt Android client. Choose a local 24-hour time and daily, weekly or selected weekdays. Switch on and save to request permission. The bell indicates an enabled preference. Check access and send a test from Settings. If Android blocks alerts, restore app and channel access in Android settings and reopen BrowShelf.

Tap an alert or **Play now** to open the saved game. **Snooze** opens a choice of 15, 30 or 60 minutes. Editing or disabling clears the pending snooze. Deleting the game removes its schedule. The optional daily digest opens the Library and lists selected saved daily or mixed catalog games. It starts off and runs independently. Disable individual schedules for those games to avoid multiple alerts. Opening a game never marks a puzzle complete.

Schema 5 stores local schedules and selected games. No account, push token, internet access or background polling is needed for reminders. Titles can appear on the lock screen. Android may delay alerts. Expo Go and old builds show reminders as unavailable. Use a bundle compatible with the current database schema. See [Android setup and verification](android-development.md#phase-6-local-reminders) before testing.

### Notification preferences

In **Settings → Reminders**, preview Friendly, Simple or Minimal messages and choose system sound and vibration independently. Android channel settings and Do Not Disturb take precedence. Follow system, 12-hour and 24-hour affect display only. Preferences use the existing SQLite settings table.
