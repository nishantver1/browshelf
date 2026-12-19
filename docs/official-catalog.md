# Official catalog verification

The [published repository](https://github.com/nishantver1/browshelf-catalog) serves main at the fixed HTTPS URL in `src/features/catalogs/official.ts`. Startup and opening Sources do not contact GitHub. Only an explicit preview starts the native request. Redirects, non-200 responses, invalid JSON, unexpected IDs and duplicate sources cannot produce a recommended preview. An ID or title from another URL never earns the badge. Confirmation remains separate.

```text
https://raw.githubusercontent.com/nishantver1/browshelf-catalog/main/catalog.json
```

## Reviewed release candidate

Version 1.1.0 adds 15 Anime games to the 56 original entries for 71 canonical HTTPS URLs in 12 categories. Of the 59 daily entries, 24 also have a replay mode tagged free play. The remaining 12 entries are replay-only in this release. Mode tags describe available play patterns, without guaranteeing unlimited access. The official catalog has 11 destinations in common with the 14 built-ins. This leaves 60 additional destinations, with no changes to Featured or Library seeding.

See the separate repository's VERIFICATION.md for per-game links, modes, redirects, JavaScript requirements and exclusions. A page or shell that a research client could retrieve still needs physical WebView testing. The catalog has no artwork. The app uses local covers and category icons. Schema 6, the cache quotas and the per-game confirmation rules are unchanged.

## Compare the reviewed baseline

Use Node 24.3 or later. The independent repository checks a strict draft-07 schema, canonical HTTPS addresses, duplicate IDs, normalized URLs and titles, modes, file limits, plain text and the link inventory. The app's tests separately exercise the actual TypeScript validator, preview, confirmation, SQLite, filters and preservation. The test fixture is outside the app's runtime import graph.

```bash
(
  set -eu
  cd ~/Projects/browshelf-catalog
  npm ci --ignore-scripts --no-audit --no-fund
  npm test
  cmp catalog.json ../browshelf/fixtures/catalogs/official.json
  cd ../browshelf
  BROWSHELF_CATALOG_FILE=../browshelf-catalog/catalog.json npm test -- official.test
)
```

For updates, follow the catalog repository’s MAINTENANCE.md. Review any fixture changes and the exact URL to public title mapping in `src/features/community/publicGames.json` together. The mapping is bundled solely for local report lookup. It cannot install or refresh a source. Unknown or changed URLs leave the public name for the reporter to supply on GitHub.

## Verify the hosted file

Run this from the same reviewed checkout once GitHub has the file. The command makes a direct unauthenticated HTTPS GET, refuses redirects by requiring status 200, compares the bytes, and runs both validators on the downloaded file. A stale cache, HTML page, status 404, redirect or any difference blocks promotion. Do not replace the local catalog with the response.

```bash
(
  set -eu
  cd ~/Projects/browshelf-catalog
  url=https://raw.githubusercontent.com/nishantver1/browshelf-catalog/main/catalog.json
  file=$(mktemp)
  trap 'rm -f "$file"' EXIT
  code=$(curl -q --proto '=https' --silent --show-error --max-time 15 --max-filesize 524288 --output "$file" --write-out '%{http_code}' "$url")
  test "$code" = 200
  cmp catalog.json "$file"
  node validate.mjs "$file"
  cd ../browshelf
  BROWSHELF_CATALOG_FILE="$file" npm test -- official.test
)
```

The Phase 7.4 review retrieved matching 1.0.0 content through two readers and checked it with both validators. Neither exposed numeric status. Repeat the direct check above on a networked workstation and follow the [Android checklist](android-development.md#phase-74-community-contributions). Each preview independently enforces the status check.
