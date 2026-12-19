# Community catalog format v1

Serve a single UTF-8 JSON object at a direct HTTPS URL. Use plain descriptions and stable IDs. The catalog is declarative metadata. The engine has no script, extension, HTML rendering or native command interface.

## Example

```json
{
  "schemaVersion": 1,
  "id": "example.tiles",
  "name": "Tile puzzles",
  "description": "Games about combining tiles.",
  "author": "Example curator",
  "homepage": "https://example.org/tiles",
  "version": "1.0",
  "updatedAt": "2026-12-17T00:00:00Z",
  "games": [
    {
      "id": "2048",
      "title": "2048",
      "url": "https://play2048.co/",
      "description": "Slide tiles to combine matching numbers.",
      "category": "Casual",
      "tags": ["merge", "math"],
      "coverUrl": "https://example.org/tiles/2048.png",
      "daily": false
    }
  ]
}
```

The example artwork URL is illustrative. [The local sample](../fixtures/catalogs/sample.json) uses 11 bundled game descriptions and destinations. It omits the three unverified New York Times links. The fixtures directory also contains malformed JSON as text, an unsupported version, duplicate IDs, an unsafe scheme, 501 entries and an invalid replacement for the sample. Run `npm test -- catalog.test` without hosting any files.

## Required fields and limits

| Field | Rule |
| --- | --- |
| schemaVersion | Number 1 |
| id | Catalog and game IDs match `^[a-z0-9][a-z0-9._-]{0,63}$`. Catalog IDs are unique on the device. Game IDs are unique per catalog. |
| name, author | Strings up to 100 UTF-16 code units each |
| description | Required on both levels, up to 1,000 units |
| version | Publisher's release label, string up to 64 units |
| updatedAt | UTC calendar timestamp in the example format, optionally with three fractional digits before Z |
| games | Array of 1–500 objects |
| title, category | Strings up to 100 units each |
| url | Game destination validated by the player's HTTP(S) navigation policy. Normalized URLs must be unique within a catalog. Android release settings can block HTTP. |

Optional fields are catalog `homepage`, game `coverUrl`, game `daily` (boolean indicating a daily puzzle is available), and game `tags` (up to 16 strings of 40 units each). Omit unavailable fields. Null is invalid. All URLs have a 2,048-unit limit before and after normalization and forbid credentials. Source, homepage and cover URLs require HTTPS, a multi-label DNS hostname with an alphabetic suffix and no fragment. IP literals, local suffixes and single-label names fail validation.

Text is trimmed and must be nonempty. Control characters, unpaired surrogates and bidirectional embedding and isolate controls are rejected. Unknown fields are discarded. Treat accepted values as untrusted plain text. Never interpolate them into HTML, CSS, scripts or SQL. A single invalid entry rejects the entire update. Both the decoded download and the compact normalized snapshot must fit in 512 KiB. Use unique JSON keys. The parser applies standard JSON.parse behavior, including last-value handling for repeated object keys.

## Engine API and persistence

```ts
const sources = catalogRepository(await openLibrary())
const service = catalogService(sources)
const draft = await service.preview(sourceUrl, abortController.signal)
// Show draft.url and draft.catalog. Only continue after explicit confirmation.
const installed = await draft.confirm()
// Later, on manual refresh
const result = await service.refresh(installed.url, anotherController.signal)
if (result.status === 'cached') showRefreshError(result.error)
```

This illustrates a caller supplying its own URL, cancellation controller and error display. Share one service instance for request deduplication. Preview validates the response in memory and checks duplicate IDs and normalized URLs. Confirmation stores that response without contacting the provider again. The lower-level refresh API can register an unknown URL, so Browse only uses it for installed sources. A subsequent refresh must keep its ID. Use `sources.get(url)` or `sources.all()` offline, `setEnabled(url, false)` to suspend a source and `remove(url)` to forget it. Disabled sources retain their cache for management. Only offer enabled entries. Browse calls the shared Library provider’s `saveGame` after individual or group confirmation. It serializes saves, updates the visible Library and skips existing normalized URLs. The headless repository also offers `sources.addToLibrary(url, gameId)` for callers that reload state themselves. Group additions run in order. If one fails, previous saves remain and the user can retry the remaining entries. The Library checks normalized URLs again and returns its usual duplicate error. Saved games have independent row IDs, local covers where available and their own settings.

Schema 6 adds only `catalog_sources`. Each row stores a bounded JSON snapshot including games, source URL, ID, enabled flag, revision, successful check time in epoch milliseconds and HTTP validators. A single SQL statement replaces a snapshot and its validators atomically. Revision checks protect against late writes after changes or removal. Whole snapshots keep writes simple at the cost of parsing all games on read. The write statement limits installations to 12 sources and checks total compact manifest bytes against 4 MiB, including disabled sources. An update excludes its old snapshot from the sum. SQLite page overhead, validators and source URLs are outside the manifest quota. No existing cache is evicted automatically. There is no schema change in Phase 7.2.

## Transport and trust

- Refresh runs on demand with a 15-second download deadline. Callers can cancel independently. When the last caller cancels, the native call is cancelled. DNS work may finish later. Cancellation cannot undo a database write already issued.
- The Android client uses platform TLS, a separate cookie-free OkHttp client, direct connections and no redirects, including HTTPS redirects. It checks the addresses supplied to the connection and refuses mixed public/private answers. This conservative policy can block legitimate proxies, private hosts and some IPv6 networks. It cannot establish how a VPN, DNS resolver or network routes an apparently public address.
- HTTP 200 requires a valid body. Conditional requests send only the source's stored ETag and Last-Modified as validators, limited to printable ASCII and 512 characters each. HTTP 304 requires an existing conditional request and advances the local check time. A failed refresh returns the last enabled snapshot with an error when available. Initial failures reject.
- Providers see ordinary request information including IP address, timing, requested URL and validators, which can identify repeat visits. Avoid secrets in URLs. No Library, WebView cookies, reminders, preferences or statistics are sent. Local SQLite uses the app's existing storage protections.
- HTTPS does not authenticate authors or guarantee safe game content. Release labels and timestamps are informational. There are no signatures or downgrade checks. Game links follow the existing player policy, which permits local HTTP(S) addresses. Homepage and artwork URLs receive syntax checks only. The engine never fetches them or launches games. Any future remote image loader needs its own network and decoding safeguards.

## Official catalog profile

The [release checklist](official-catalog.md) covers the separate repository and the recommendation that appears only after a successful live preview. Its JSON Schema is a stricter subset of schema 1. The official file requires a daily flag, mode tags, curated categories and plain HTTPS links without artwork. Community schema 1 remains unchanged. The app validates the official file through the same production parser and guarded Android downloader. Its local fixture supports regression tests only. Promotion is tied to the reviewed address, and the preview checks the catalog ID before confirmation.
