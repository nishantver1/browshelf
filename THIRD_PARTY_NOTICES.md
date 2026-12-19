# Third-party notices

The [MIT license](LICENSE) covers BrowShelf contributions. Upstream code, data, fonts, websites and marks retain their own terms. Keep these notices and applicable license texts with redistributed copies.

## Reading and distributing notices

The Android build provides a searchable index under **Settings → About → Third-party licenses**. It reads a local UTF-8 asset. Keep the matching `.licenses.txt` companion beside each release APK. The [notice generator](plugins/notices.js) combines this overview with the application and catalog licenses, Apache terms, [additional native texts](docs/licenses/native.txt), direct dependency licenses and upstream notices. This disclosure does not grant rights to the underlying SDKs.

## Software and icons

The [npm lockfile](package-lock.json) records exact dependency versions. The following MIT attributions apply with the permission and warranty terms in [the accompanying MIT text](LICENSE). See also [installed license texts](docs/licenses/npm-direct.txt).

| Component | Attribution |
| --- | --- |
| React, React DOM, React Native | Meta Platforms, Inc. and affiliates |
| Expo SDK and modules including Router, SQLite and Notifications | 2015–present 650 Industries, Inc. (Expo) |
| @expo/vector-icons | 2015 Joel Arvidsson and 2020 650 Industries |
| react-native-webview | 2015–present Facebook, Inc. |
| react-native-safe-area-context | 2019 Th3rd Wave |
| react-native-screens | 2018 Software Mansion |
| react-native-url-polyfill | 2019 Nicolas Charpentier |

The APK includes Google's [Material Icons](https://github.com/google/material-design-icons) font under [Apache License 2.0](docs/licenses/Apache-2.0.txt). AndroidX components include Apache license files in the APK. Preserve upstream notices, including OkHttp's public suffix notice. The native runtime includes Hermes and Android libraries. This list covers identified components. See the [release checklist](docs/release-checklist.md) for distribution decisions.

## v0.1.0 transitive and native review

[Resolved inventory and library hashes](docs/licenses/release-inventory.md) · [Collected upstream notices](docs/licenses/release-notices.txt)

The preceding production candidate’s Hermes map identified 57 npm packages. Of these, 54 declare MIT or carry MIT texts. The others are @ungap/structured-clone (ISC), webidl-conversions (BSD-2-Clause) and ieee754 (BSD-3-Clause). The notice collection groups identical texts and identifies their packages. For missing package-root texts it uses Expo and React Native project terms and the [standard-navigation project notice](https://github.com/react-navigation/standard-navigation/blob/main/LICENSE). The official catalog fixture and Material Icons are accounted for separately.

The retained Android release lint model's package graph contains 196 inputs. Cached Maven POMs, installed package licenses and upstream project terms indicate 116 Apache-2.0, 70 MIT, two BSD-family and eight Android SDK terms entries. The inventory includes inputs subject to shrinking. It records all 26 packaged ARM64 shared libraries separately. The signed APK's DEX map ID matched the retained R8 mapping. Google Play services, Firebase and Install Referrer classes have matching DEX descriptors. Their presence alone does not establish runtime data collection or an active push service.

### Redistribution requirements and open items

- **Permissive notices.** Retain copyright and permission texts for MIT and ISC, BSD conditions and disclaimers, and the Apache license, applicable NOTICE contents and modification notices. The collection includes available AAR notice records, Commons IO and Codec notices and OkHttp's public suffix notice. Include these files with distribution and keep the attribution accessible to APK recipients.
- **Android SDK terms.** Install Referrer, five Google Play services artifacts and two Firebase artifacts declare SDK terms. Review the [Android SDK agreement](https://developer.android.com/studio/terms) and applicable component redistribution conditions separately. [Google's notice guidance](https://developers.google.com/android/guides/opensource) requires appropriate display. The APK contains AndroidX license entries and an OkHttp notice. The revised build exposes the collected texts offline and verifies its companion during promotion. Test this on the newly signed build. POM metadata refers to SDK terms for Install Referrer 2.2, Play services base, basement, cloud messaging, stats and tasks, and Firebase IID interop and measurement connector. Confirm the maintainer’s applicable [Google APIs](https://developers.google.com/terms) and [Firebase terms](https://firebase.google.com/terms) and client-library redistribution rights. These terms are separate from the notices. No standalone SDK is offered.
- **Nested materials.** Google AAR records include J2ObjC GPL and Classpath exception text and Kotlin compiler notices for LGPL trove4j. No corresponding J2ObjC, GNU Trove or Kotlin CLI classes were identified in the matching R8 mapping. Preserve the supplied notices. These compiler and dependency records alone do not establish distribution of those components. If present, determine exact file scope, exceptions and applicable source or relinking obligations before release.
- **Native code.** [Hermes](https://github.com/facebook/hermes/blob/main/LICENSE) and [Fresco](https://github.com/facebook/fresco/blob/main/LICENSE) declare MIT. [SQLite core](https://sqlite.org/copyright.html) is public domain. Keep the terms of its Expo wrapper separate. [Bolts](https://github.com/BoltsFramework/Bolts-Android/blob/master/LICENSE) and shaded protobuf have BSD obligations. [Zstandard](https://github.com/facebook/zstd/blob/dev/LICENSE) has a BSD option. [LLVM libc++](https://github.com/llvm/llvm-project/blob/main/libcxx/LICENSE.TXT) carries LLVM exceptions. The supplemental texts are workstation references. They are not proof of the exact source revisions inside prebuilt libraries.
- **Additional native texts.** The supplement records [Hermes](https://github.com/facebook/hermes/blob/main/LICENSE), [Fresco](https://www.snap.com/terms/license-android), [Yoga](https://github.com/facebook/yoga/blob/main/LICENSE), [Infer](https://github.com/facebook/infer/blob/main/LICENSE), [fast_float](https://github.com/fastfloat/fast_float/blob/main/LICENSE-MIT), Boost, glog, libpng and GIFLIB. Version-specific notices include the [Bolts Tasks 1.4.0 BSD text](https://github.com/BoltsFramework/Bolts-Android/blob/1.4.0/LICENSE), glog, Boost, double-conversion, fmt, fast_float, gflags and nlohmann/json. Versions follow the React Native 0.88.2 Gradle catalog. The supplemental file records source URLs and Git blob identifiers. GIFLIB and libpng reference copies come from local license files. The earlier APK and NDK r27b ARM64 libc++ libraries have the same ELF build ID `6783a7f3a0d9c67c55a74cadc441ed55aaa493da`. The file includes libc++, libc++abi and libunwind terms from the NDK’s LLVM base revision.
- **Remaining limits.** Recheck the native library versions against the replacement APK. The exact set of vendored code in the Hermes and Fresco prebuilts and the applicable codec notices remain unconfirmed. Confirm publisher acceptance and applicability of the SDK terms above. An inventory alone cannot demonstrate clearance.

## Optional subscriptions

[EasyList](https://easylist.to/easylist/easylist.txt) and [EasyPrivacy](https://easylist.to/easylist/easyprivacy.txt) are by [The EasyList authors](https://easylist.to/). Their [license page](https://easylist.to/pages/licence.html) offers GPL 3 or later or CC BY-SA 3.0 or later unless otherwise specified. BrowShelf uses the [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) option. The app downloads selected lists directly and parses a limited subset on device. The bundled selectors and network rules were written separately. Upstream feeds and compiled list copies are excluded from the source distribution and APK.

When sharing list material, preserve attribution, source, notices and the license link. Indicate modifications and share adaptations under applicable ShareAlike terms without adding restrictions. Check exceptions and referenced material separately.

## Catalogs, games and artwork

The official test snapshot in `fixtures/catalogs/official.json` comes from [browshelf-catalog](https://github.com/nishantver1/browshelf-catalog), © 2026 BrowShelf catalog contributors, [MIT](docs/licenses/catalog-MIT.txt). Other hosts may set different terms.

BrowShelf independently organizes links and is unaffiliated with the game providers. Websites deliver their own games. Titles identify destinations. Publisher names, trademarks, graphics and game content belong to their respective owners. A listing grants no permission to reproduce game assets, bypass access restrictions or imply endorsement. Check rights before distributing covers or screenshots. See [branding](docs/branding.md).
