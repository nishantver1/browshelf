# Android screenshot checklist

Capture the production build on a clean Android test device or emulator. Record the version, Android API, display size and theme in the pull request. Use native-resolution portrait PNGs at the same scale. Keep the system bars consistent and the controls readable. Use the actual UI without mockups, compositing or generated screens.

| Done | Filename | Capture |
| --- | --- | --- |
| [ ] | `01-library-light.png` | Library grid in light mode with disposable entries |
| [ ] | `02-library-dark.png` | Same grid and scroll position in dark mode |
| [ ] | `03-browse.png` | Featured collections with cleared artwork |
| [ ] | `04-community-catalogs.png` | Catalogs after adding a public source, with filters visible |
| [ ] | `05-player.png` | WebView toolbar on a page you own or have permission to show |
| [ ] | `06-reminder-editor.png` | Weekday selection and local time for a test title |
| [ ] | `07-content-blocking.png` | Global switches and optional subscriptions |
| [ ] | `08-blocking-statistics.png` | Genuine counters from a clean test session |

- [ ] Use Do Not Disturb and check for accounts, private addresses, notifications, keyboard suggestions, personal schedules and device identifiers.
- [ ] Confirm rights to every visible asset. Avoid publisher logos, film stills, advertisements and copyrighted gameplay. Recapture unsafe screens.
- [ ] Review PNG metadata and dimensions, then add relative links with descriptive alt text to the main README. Check GitHub light and dark rendering.
