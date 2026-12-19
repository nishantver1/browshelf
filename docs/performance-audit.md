# Phase 9.1 performance audit

18 December 2026. These are local desktop results from Node 26.15, Jest, the React test renderer, in-memory Node SQLite and a standalone JVM. Android startup, frame times, battery and RSS remain unmeasured.

## Library

| Games | Mount before / after (ms) | Toggle before / after (ms) | SQLite read (ms) | Search + title sort (ms) |
| ---: | ---: | ---: | ---: | ---: |
| 50 | 105 / 106 | 11 / 2 | 0.10 | 0.01 |
| 200 | 46 / 67 | 31 / 5 | 0.45 | 0.03 |
| 500 | 109 / 109 | 74 / 9 | 1.00 | 0.10 |

Temporary runs used the LibraryScreen test harness, grid layout, synthetic titles and one enabled reminder per game. Each mount is a single observation in ascending size order, including cold harness overhead at 50. After entering selection, timed seven alternating taps on one game and took the median. Lookup of the test element was outside the timed section. Mock controls and icons exclude native layout, GPU work and image decoding. Differences in mount times are inconclusive. Selection updates improved across sizes.

The Library now builds an enabled-reminder ID set and memoizes individual rows with stable callbacks. Selecting one game no longer needs every card to render again. First entry into selection changes all controls. A trial publishing the motion preference through the theme context raised the 500-game mount to 200 ms. Separating motion consumers restored the observed 109 ms. The shelf still mounts every row. Measure first paint, scrolling and memory at 500 on a phone before considering virtualization.

Reads used repository.all on synthetic game rows with the production schema. Search used visibleGames with the query “game” and title order. Median per operation across five timed batches after one warmup, 20 reads or 100 filters per batch. The 71-game fixture parsed in 3.6 ms with the same method and ten parses per batch. No index or cache migration was justified for full ordered reads and local substring filters.

## Native filtering

Run `bash scripts/test-network.sh --benchmark`. The synthetic JVM benchmark builds 57,797 ad and 48,098 tracker rules. The final run took 161 ms to compile with an approximate retained heap delta of 11,069 KiB. Five batches of 100,000 lookups took 64, 64, 58, 60 and 59 ms. With counters they took 64, 62, 63, 62 and 63 ms. The initial run measured 160 ms and 11,071 KiB with lookup medians of 61 and 64 ms respectively. No meaningful native speed change is inferred. These runs do not measure peak allocation, actual live EasyList or EasyPrivacy contents, or Android memory.

## Lifecycle and recovery

- Startup hydrates local SQLite and preferences. Catalog preview does not run on launch. Selected filter subscriptions can refresh while active. Test cached lists, no network and a failed refresh on device.
- WebView ownership stays with the player. A 45-second loading timer is cleared on changes and disposal. Renderer termination offers recreation. The native view drops policy state on disposal. Check repeated open, Back, fullscreen and audio teardown for retained resources.
- Session polling is isolated from the player at two seconds with focus, foreground and in-flight guards. Statistics flush every 15 seconds while active and on lifecycle changes. The statistics screen refreshes every minute while focused and active. Pending native batches are acknowledged after persistence. Check background wakeups and day rollover on device.
- Reminder reconciliation indexes games once and builds a selected-ID set only for the digest. Ordinary reminders no longer scan the entire shelf to build unused digest text. Reconciliation compares desired and pending schedules after commit and on resume. Exercise permission changes, timezone changes, process death and rapid saves.
- Catalog requests have cancellation and timeouts. Stored snapshots survive failed refreshes. Check twelve sources and slow storage on device before changing cache strategy.

See the [device protocol](release-checklist.md) for Android measurements and unresolved gates.
