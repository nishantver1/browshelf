# BrowShelf identity · Phase 10.1A

**BrowShelf**  
Your games. One shelf.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/branding/wordmark-dark.svg">
  <img src="../assets/branding/wordmark-light.svg" width="340" alt="BrowShelf">
</picture>

## Colour and lettering

| Usage | Background | Brow | Shelf |
| --- | --- | --- | --- |
| Light | White `#FFFFFF` | Charcoal `#19151F` | Purple `#7625C5` |
| Dark | Charcoal `#141218` | White `#FFFFFF` | Lavender `#C9B6FF` |

The launcher stays purple on white in both modes unless the user chooses Android themed icons. Do not add a gradient, shadow, border, texture or illustration. Keep the two words joined, the capital B and S intact and the 5:1 wordmark proportions unchanged. Place the tagline separately in ordinary readable text.

**Typography and licensing.** The nine letterforms are original, bold rounded sans-serif outlines drawn directly in `plugins/lettering.js`. They use a shared baseline, cubic and quadratic curves and even-odd counters. No typeface file, third-party glyph outlines or external font service is used. No third-party font licence or attribution is required for this lettering. The artwork has no separate font licence. See the [MIT licence](../LICENSE) and [third-party notices](../THIRD_PARTY_NOTICES.md). Existing application text and Material Icons retain their own typography and terms.

## Files

Each base name below is available as SVG and PNG in [assets/branding](../assets/branding/). SVGs contain paths and rectangles, with no live text, scripts or external dependencies.

| Base name | PNG dimensions | Use |
| --- | --- | --- |
| wordmark-light, wordmark-dark | 1440 × 288 | Opaque backgrounds for GitHub, documents and sharing |
| inline-light, inline-dark | 720 × 144 | Transparent lettering on matching app surfaces |
| icon | 1024 × 1024 | Square launcher and GitHub avatar |
| adaptive-foreground | 1024 × 1024 | Transparent controller, shelves and ring |
| adaptive-background | 1024 × 1024 | Opaque white, represented in Expo by the equivalent colour |
| monochrome | 1024 × 1024 | Black symbol with the same alpha mask for system tinting |

The README uses a GitHub-compatible picture element with a light fallback. Use alt text “BrowShelf”. Library keeps its heading and tagline. Settings keeps its heading and uses a single accessible logo in About, capped at 150 dp wide and scaled down to the available space. The resolved app theme selects the inline variant.

## Launcher and splash

The launcher source in `app.json` supplies a full square icon, adaptive foreground, solid white background and monochrome layer. The [approved reference](../assets/branding/logo-reference.png) is redrawn in [plugins/symbol.js](../plugins/symbol.js). The ring uses #671DAA, the controller #571695 and both shelves #9054CD. Even-odd cutouts expose the background through the controls. The GitHub avatar and standard launcher share icon.png with a centred 780 × 789 px ring. The adaptive and monochrome layers scale the same paths to 572 × 578.6 px. The checker tests every visible pixel against the [66 dp safe circle on a 108 dp layer](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive) and applies circular, square and rounded-square masks in the central 72 dp. Android 13+ launchers can tint the monochrome mask when themed icons are enabled.

The [Expo branding plugin](../plugins/withBranding.js) writes native vector drawables and resource qualifiers at every prebuild. Android 7–11 use a centred 220 × 44 dp wordmark in the launch window. Android 12+ uses the same symbol at 175.3 dp high inside the system's 288 dp canvas with a 192 dp safe circle. The drawable retains the resource ID browshelf_monogram for APK checks. The night variant uses #C9B6FF, #E0D3FF and #AC88EC on the existing charcoal background. The wide wordmark would become too small under that [splash icon mask](https://developer.android.com/develop/ui/views/launch/splash-screen). Native colours follow Android's day/night resources before SQLite loads. The saved app preference takes over after launch, so a forced appearance may differ from the launch background. No extra splash activity, timer, runtime font or animation has been added.

## Regeneration and verification

Run from the repository root. Generation uses Node and the host's `rsvg-convert` CLI from librsvg. The optional image checks use Python 3 with Pillow and WebP decoding. These are workstation tools. The generated files are included in the workspace so a regular app build does not need the SVG renderer or Pillow.

```bash
npm run brand:generate
npm run brand:check
npm run android:prepare
npm run brand:check -- --android
python3 scripts/test-clean-react-release.py
```

Two runs produced identical file hashes with librsvg 2.63.4. Different renderer versions may rasterize edge pixels differently. Edit the vector source, regenerate both formats and verify the colours, masks and all five Android densities. Never edit generated Android assets by hand.

## Private preview verification

```bash
cd ~/Projects/browshelf
adb shell getprop ro.product.cpu.abilist
npm run android:preview && npm run android:audit
```

The default ARM64 file is `dist/previews/browshelf-arm64-v8a.apk`. Stop on any failure because a previous file may still exist. See [in-place installation](android-development.md#in-place-installation) for the installed signer comparison before updating.

After prebuild and before Gradle, the preview script removes only `android/app/build/generated/res/react/release`. A missing directory is fine. A symlink along that path stops the cleanup. This forces regeneration of Metro resources and avoids old PNGs sharing Android resource names with replacement WebP covers. Debug, source resources, unrelated outputs, caches, dependencies, signing material and device data remain untouched.

Build twice on the workstation. On a test device verify the legacy and adaptive launcher shapes, switch Android themed icons on and off, and cold-start in system light and dark modes. Check both sides of the Android 12 transition where devices are available. Confirm the Library tagline and all 14 covers, test Settings in Light, Dark and System, verify the About logo is announced once, and confirm saved games and reminders survive the in-place update.
