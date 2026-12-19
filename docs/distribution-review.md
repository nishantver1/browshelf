# v0.1.0 distribution review

Updated 19 December 2026. These decisions apply to the revised source. The previously signed APK predates the replacement artwork and offline notices. A new production build and device verification are required.

## Artwork

The maintainer requested replacement of both legacy JPEGs. [The local drawing script](../scripts/generate-starter-covers.py) creates each composition from geometric paths in an empty SVG using Python, librsvg and Pillow. It renders at 1800 × 1980, downsamples to 600 × 660 and writes RGB JPEGs without copying metadata. Run `python3 scripts/generate-starter-covers.py` at the app root. Two local runs produced the same hashes below. Renderer or JPEG library changes can affect byte output.

| Asset | Provenance |
| --- | --- |
| word-puzzle.jpg | Three purple, cream and gold tiles spelling JOY. All letter outlines are strokes in the script. No font or game interface was sampled. |
| ocean-trivia.jpg | Turquoise fish, bubbles and wave drawn with curves and circles. No external illustration or photo. |
| Twelve existing WebP covers | The [roadmap](../ROADMAP.md) describes original designs. The [conversion record](apk-size.md) covers lossless conversion. Original creation records and permission for distribution still need confirmation. |
| Approved logo and wordmark | Preserved [reference](../assets/branding/logo-reference.png), local lettering, symbol paths and generated assets. Retain provenance for the supplied reference and derivative permissions. |

The new starter compositions use no legacy JPEG pixels, publisher assets, downloaded fonts or third-party templates. The script is part of the MIT project. No separate third-party license was introduced for these drawings. Visual inspection alone does not establish trademark or copyright clearance for other assets.

## Presentation policy

Featured games, saved games, reminders and community entries all use the integrated WebView. BrowShelf validates URLs and preserves its WebView security restrictions. The optional **Open in browser** action remains available in the menu and on the error screen. A loading failure does not launch another app automatically. The default filtering setting is off. Global settings, per-game overrides and domain allowlists govern filtering in the player.

The routing tests establish which component receives the URL. They cannot establish that a site will load, authorize its presentation or waive provider terms. Respect authentication, paywalls, explicit embedding restrictions and other access controls. Leave blocked content unavailable.

The review compared all 14 bundled listings with the 71 games in the local [official catalog snapshot](../fixtures/catalogs/official.json), identical to the sibling repository's catalog 1.1.0. Eleven titles overlap. Each official destination was submitted for a public-page check. Results ranged from useful publisher terms to JavaScript shells and inaccessible pages. No accounts, payments, gameplay, actual WebView sessions or region-specific terms were tested. The policy applies in this app without changing the catalog format, publishing a new feed or changing existing saved URLs.

### Unresolved provider questions before distribution

| Destinations | Reason |
| --- | --- |
| Quordle | [Merriam-Webster linking rules](https://www.merriam-webster.com/terms-of-use) restrict framing and surrounding material with another identity. Clarify whether the branded WebView and optional filtering are acceptable before publication. The provider requests contact about links. No contact or endorsement is claimed. |
| Wordle, Connections, Strands | [NYT terms](https://help.nytimes.com/hc/en-us/articles/115014893428-Terms-of-Service) were inaccessible. Confirm rules for linking, embedded presentation, accounts and subscriptions. |
| Framed, TimeGuessr, Sudoku | [Framed](https://framed.wtf/tos) protects movie imagery and restricts disruption. [TimeGuessr](https://timeguessr.com/termsofuse) protects photographs and had an unresolved WebView 503. [Easybrain](https://easybrain.com/terms.html) restricts interference with its apps. Web applicability needs confirmation. |
| Anime Music Quiz | [Service rules](https://animemusicquiz.com/legal/tos) address third-party modifications. Clarify whether optional cosmetic or network filtering would conflict with those rules. |
| Daily Chess Puzzle | [Chess.com linking conditions](https://www.chess.com/legal/user-agreement) warrant preserving site presentation. |
| Immaculate Grid, Missing XI, Animedle, Bleachdle | [Sports Reference](https://www.sports-reference.com/termsofuse.html), [PlayFutbol](https://playfutbol.app/terms-of-service/), [Animedle](https://animedle.org/terms-conditions/) and [Bleachdle](https://bleachdle.org/terms-conditions/) terms could not be retrieved. Verify applicable restrictions directly. |
| First Notes, Endless Notes, AniQuiz Ending, Songless Anime | Public-page retrieval failed. Verify media compatibility and any restrictions on presentation or filtering. |

These concerns remain open. The app applies no provider-specific routing rule. Resolve any conflicting terms or reconsider the listing before publication. No legal clearance is claimed.

### Remaining entries

No specific prohibition on the reviewed presentation was established for these entries. Keep optional filtering off by default. Many landing pages provide only a JavaScript shell. Absence of a visible restriction is inconclusive. Paid options to remove ads do not give permission to bypass a paywall. Recheck provider terms before release.

| Catalog category | WebView entries |
| --- | --- |
| Casual | 2048, Draw a Perfect Circle, Infinite Craft, Little Alchemy, Little Alchemy 2, The Password Game |
| Food | Costcodle, FoodGuessr, Scrandle |
| Gaming | Gamedle, GuessThe.Game, LoLdle, Minecraftle, Squirdle |
| Geography | Flagle, Globle, MapTap, Travle, WhereTaken, Worldle |
| History | Chronophoto |
| Logic | Domino Fit, enclose.horse, Hashi, Kakuro, Lichess Puzzles, Light Up, Mathler, Nerdle, Nonograms, Nurikabe, Shikaku, Slitherlink, Tents |
| Movies | CineNerdle |
| Music | Bandle, Spotle |
| Sports | 38-0, 7-0, 82-0, Poeltl |
| Trivia | Daily Tens, Krillion |
| Word | Contexto, Minute Cryptic, Redactle, Semantle, Squareword, Waffle |
| Anime | AniGuess, Anirift, Guess the Anime, Narutodle, Onepiecedle, Dragonballdle, Jujutsudle, Pokédle |

Review sources include the catalog's [verification records](https://github.com/nishantver1/browshelf-catalog/blob/main/VERIFICATION.md), [FoodGuessr terms](https://www.foodguessr.com/terms-of-service), [38-0 rules](https://www.38-0.org/terms), [Redactle terms](https://redactle.net/terms) and [Lichess terms](https://lichess.org/terms-of-service). Respect usage limits, attribution, accounts and ad-supported access. Keep the independent-project disclaimer and avoid publisher logos, film imagery and unlicensed content in promotional material. The app does not redistribute hosted games.

## Release evidence still required

- Compare the rebuilt APK and downloadable notices using [release verification](release-signing.md). Confirm the native dependency graph and any additional linked notices. Review [unresolved SDK and native attribution details](../THIRD_PARTY_NOTICES.md).
- Launch Featured games, an official saved game and a reminder on Android. Check the integrated player, global filter settings, per-game overrides and allowed domains. For a failed page, verify that retry and optional external opening remain available and that no automatic handoff occurs. Respect website restrictions throughout.
- In airplane mode open Settings → About → Third-party licenses. Search for Hermes, Kotlin and Material Icons. Open and scroll a long notice, use Android Back, check both themes and test large text and TalkBack.

## Artwork identifiers

```text
4085f8f563c2e95d5f2bfff3cce3fa944455fcfa1884e9439d5e11fe38817aaa  assets/covers/2048.webp
bb7d52044e05d11d5a897a0c520cb29b597609b18f90645f5c150e369bc23da2  assets/covers/connections.webp
95a11af256376ba0c93ce2670363c581d19f5a48ebc053231be7df39ffa87556  assets/covers/contexto.webp
80002253214fd02a6cddd005bc1b762ae49fdbc79bc6261659d7122d924e7bbe  assets/covers/framed.webp
eae5ee18f772d7b1003aa8ae35b4eb28d9fdb312badbfe683a0bca905d5d0a5a  assets/covers/globle.webp
641357af7174877f0751dd5c03c2d226b435f60d18b1d2275675f76512a51375  assets/covers/infinite-craft.webp
21719cb840c1da71b5b63fd81d6ddde98ed2f98ddea805d930e52856fb69e1ca  assets/covers/ocean-trivia.jpg
21ed877d35b84aea597bb0d21c8e7baf8af8ca85b9a44f634e1512c293b86740  assets/covers/quordle.webp
b3a9a25da0433170e426415da8c14ecffde4287ff9016bf1d93c587b34ebb850  assets/covers/strands.webp
ee4168c8fff2dc3f3ad7ef38bd5249ac722d3a8dd3201096960bc184fb605dd9  assets/covers/sudoku.webp
09be6cb13775bd3d0ee9938ed8b1464c58af330bd37708fe0edd2dd23b462920  assets/covers/timeguessr.webp
866c568a5edfcc9abc004ea2d52ee2093aa5cd24b086843d3ecc85cbdbac8d38  assets/covers/travle.webp
ee808911d1feba367d9dd645c1e181c3467403eee3a172ac82167046f0586e92  assets/covers/word-puzzle.jpg
8c4f345af9db92977f49bb8e6b739d8ea3a6bc50698dbe02c334504556529b9f  assets/covers/worldle.webp
bd4a0dcc7f9e68fcfb65fac137415956d69b3d0c75a140d8b163272f6e40f34c  assets/branding/logo-reference.png
6bc4a715ee8e6b4ae0c05b7dce592f68ffb5f26243ea3e54c89065b4755b7e2d  plugins/symbol.js
dd1fb6b92f0637966c654e0980a73b11f9f3f6f52caeff4eb02ba28ad361d0ed  plugins/lettering.js
```
