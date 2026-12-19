# BrowShelf backup format v1

**A .browshelf file is unencrypted UTF-8 JSON.** Saved custom game URLs can reveal private hosts, interests, invitation paths or account information. Titles, categories, domain lists, catalog addresses, schedules and optional counters may also be sensitive. Keep the file private. Review it before moving it between devices. Never use a backup from an untrusted sender to change your settings without inspecting it first.

Phase 8.1 supplies a local engine. Storage selection, file sharing and confirmation screens are outside this phase. There is no cloud sync, automatic backup or account requirement.

## Example

This selective backup includes one game, one weekly reminder and a theme. The test suite parses this example.

```json
{
  "formatVersion": 1,
  "appVersion": "0.0.0",
  "createdAt": "2026-12-17T00:00:00.000Z",
  "games": [
    {
      "id": "example",
      "title": "Example",
      "url": "https://example.org/",
      "category": "Word",
      "favourite": true,
      "fullscreen": false,
      "agent": "mobile",
      "blockingOverride": "global"
    }
  ],
  "reminders": [
    {
      "id": "example",
      "enabled": true,
      "hour": 9,
      "minute": 30,
      "kind": "weekly",
      "days": [1],
      "selection": []
    }
  ],
  "theme": "system"
}
```

## Envelope and sections

The three header fields are required. The format version is the integer 1, independent of the SQLite schema. appVersion is the Expo app version at export, a three-part dotted version with an optional suffix, up to 64 characters. createdAt is a UTC ISO timestamp with milliseconds. Include at least one section. Missing sections are untouched. An explicitly present empty list can clear that category in confirmed replace mode.

| Section | Data and limits |
| --- | --- |
| games | Up to 2,000 games with the fields in the example. Title and category are each 1–100 characters. Agent is mobile or desktop. Blocking override is global, on or off. Favourites and per-game preferences belong to games. Covers are resolved locally. |
| reminders | One per game plus at most one digest. Hours 0–23 and minutes 0–59 use local time. days contains unique integers from 0 (Sunday) through 6. Daily uses none, weekly one, custom one to seven. Only the daily digest uses selection, a unique array of eligible built-in daily game IDs. An enabled digest needs at least one. |
| notifications | sound and vibration booleans, style Friendly, Simple or Minimal, and clock Follow system, 12-hour or 24-hour. Device permission and channel state stay local. |
| theme | light, dark or system |
| layout | grid or list |
| blocking | Boolean enabled, network, cosmetic, popups, easyList and easyPrivacy. blocked and domains are arrays of custom blocked and allowed hosts respectively, up to 256 unique normalized entries each, 255 characters per entry. The existing domain policy accepts a leading wildcard for subdomains. |
| catalogs | Up to 12 objects containing id, url and boolean enabled. Only public DNS HTTPS source addresses are supported. The official ID and endpoint must match each other. |
| statistics | Optional aggregate snapshot. sources contains up to four source/count pairs using BUNDLED, EASYLIST, EASYPRIVACY or CUSTOM. days contains up to 30 day/count pairs using the app's integer local calendar day (0–3000000). games contains up to 2,000 game/count pairs keyed by game ID. Each key is unique. Positive integer counts are capped at one trillion each. Day and game subtotals each cannot exceed the source total. Restore retains only the current local day and preceding 29 days. |

When games is omitted, links carries only the id and url pairs needed by reminders or game statistics. This can disclose saved addresses even for a reminder-only export. No orphan or unused links are accepted. With games present, references use that section instead. The special reminder ID digest is reserved. IDs use 1–64 lowercase ASCII letters, digits, dots, underscores or hyphens and start with a letter or digit.

## Safety boundaries

- Limit input to 4 MiB before reading into memory in any future file adapter. The engine also checks the decoded string's UTF-8 size before JSON parsing. Version 1 allows at most four nested containers and 65,000 commas outside strings. Invalid structure, unknown fields, unsupported versions, malformed data, unsafe URLs, duplicates within a file or invalid relationships reject the complete input. Preview returns a validation error with field and record context where available. It stops at the first structural error.
- All data is parsed using a fixed schema. No scripts, SQL, executable rules, remote images, native code or extension payloads are accepted as instructions. Writes use bound parameters. Text is trimmed and control characters, directional overrides and unpaired surrogates are rejected. Length limits use JavaScript string length.
- Game URLs use the Library's normalized HTTP(S) policy. Catalogs use the stricter source policy. Only addresses up to 2,048 characters are accepted. Version 1 rejects URL credentials, queries, fragments and common session-bearing path patterns on import and export. This can reject legitimate parameterized game links. A failed export leaves the database unchanged. Select unrelated sections or review the saved address before trying again. Opaque secrets in arbitrary paths or free text cannot be reliably identified. The format provides neither encryption nor proof of origin.
- No cookies, WebView storage, session databases, last-played history, authentication stores, OS scheduling identifiers, snoozes, downloaded filters, catalog manifests, cache validators, native batch markers or arbitrary settings are copied. The backup contains no SQLite commands or files.
- Restore performs no network calls or catalog/filter refresh. New subscriptions use an empty manifest, zero refresh time, fresh local revision and no validators. The repository exposes an empty game list until a user refreshes manually. The normal native HTTPS and DNS checks and catalog identity checks apply then. Existing filter update policy still applies during later normal app use when restored subscriptions are enabled.

## Engine API

The Library provider binds backupEngine to its existing serialized database queue. No screen invokes it automatically. backupFilename produces a timestamped .browshelf name. The file adapter will be responsible for writing and reading strings and reloading in-memory views after a successful restore.

```ts
const raw = await backups.exportBackup(['games', 'reminders', 'theme'])
const options = { mode: 'merge' } as const
const preview = await backups.preview(raw, options)
if (preview.invalid.length === 0) {
  const result = await backups.restore(raw, options)
}
```

Omitting export selection includes all sections except statistics. Explicitly include statistics to opt in. Restore defaults to the sections present. An optional sections array further restricts restore. Empty, repeated, unsupported or absent selections are rejected. All input is validated even if only a subset is restored. Supply confirmed set to true for replace only after explicit user confirmation. The engine does not display a confirmation dialog.

Export takes a single read snapshot of committed database state. It never flushes in-flight native counters, prunes records or updates game history. The preview runs the same planner without executing writes. It returns game IDs to add, duplicate and removed game IDs, ID remaps, reminder and catalog changes, setting keys, statistics selection, conflicts and invalid entries. Preview is advisory. Restore validates again and replans against current state inside a single SQLite transaction. Re-preview if the selection or local state changes before confirmation.

## Conflict rules

| Data | Merge | Confirmed replace |
| --- | --- | --- |
| Games | Keep local games and all local edits on matching normalized URLs. Add new URLs. | Remove absent URLs and update matching game fields in place, retaining the local ID and unrelated history. Refuse deletion that would cascade into unselected reminders, digest membership or game statistics. |
| IDs | Preserve free incoming IDs. A different game occupying an ID causes allocation of the first free restored-N in file order, skipping all local and incoming IDs. | Same mapping, including reservation of IDs being removed to avoid reassigning old notifications to different games. |
| Reminders | Existing reminder for the destination game or existing digest wins. | Replace schedules and digest membership. Imported snoozes are never created. |
| Preferences | Each explicitly stored setting wins. Missing keys receive imported values. Blocking and notification objects are each one unit. | Overwrite selected keys only. |
| Catalogs | Existing ID or normalized URL wins, including disabled sources. Exceeding the combined limit rejects the operation. | Match on both ID and URL to retain a valid local cache. Remove absent subscriptions. Changed destinations start uncached. Library copies are independent. |
| Statistics | Keep the entire local snapshot when source counters already exist, avoiding double counting on repeated imports. | Replace the selected counters and advance the local batch epoch so stale native batches cannot replay. |

Reminder IDs, digest selections and game counters follow the game mapping. If games are excluded from restore, the destination must already contain the matching normalized URLs for records being installed. An identical ID alone is insufficient. Missing dependencies block the transaction.

## Recovery

On SQL failure SQLite rolls back all selected writes. No native scheduling runs until commit succeeds. Schedule-related restores read committed data and use the existing permission check without prompting. Reconciliation removes obsolete BrowShelf schedules, preserves unrelated notifications and schedules missing requests with locally derived identifiers. Lack of permission prevents scheduling. The result reports unchanged, reconciled or pending. If the bridge fails or the process stops after commit, the existing startup and foreground reconciliation retries from SQLite. SQLite and Android's notification manager cannot share one transaction. A delayed reconciliation may leave old alarms temporarily present. Do not re-import solely to retry scheduling.

Run `npm test -- backup.test` for isolated SQLite, format and reconciliation checks.
