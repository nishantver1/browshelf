# BrowShelf Android release signing

The first public alpha candidate is BrowShelf 0.1.0, version code 2, package `com.browshelf.app`, minimum API 24. ARM64 is the default. No distribution key is supplied. These commands build local artifacts only.

## Workstation setup

Use a trusted CachyOS account, Fish, JDK 17, Python 3.11+, the locked npm dependencies and the [Android SDK setup](android-development.md). Start in a private, interactive terminal without session recording. Review source, npm scripts and dependencies before running them on the signing machine. File permissions do not isolate processes running as your account.

```fish
cd ~/Projects/browshelf
set -gx JAVA_HOME /usr/lib/jvm/java-17-openjdk
set -gx ANDROID_HOME "$HOME/Android/Sdk"
set -gx PATH "$JAVA_HOME/bin" "$ANDROID_HOME/build-tools/37.0.0" "$ANDROID_HOME/cmdline-tools/latest/bin" "$ANDROID_HOME/platform-tools" $PATH
set signing "$HOME/.config/browshelf/release"
java -version
apksigner version
```

## One-time ceremony

First confirm that no distribution identity exists elsewhere. If one exists, restore and verify it. Generate a permanent key **once**, locally. This creates a new directory, refusing to reuse an existing directory. If interrupted, inspect the existing files and recover the original key before continuing. Never regenerate a key to work around an error.

```fish
mkdir -p "$HOME/.config/browshelf"
if mkdir -m 700 "$signing"
    set oldmask (umask)
    umask 077
    keytool -genkeypair -storetype PKCS12 -keystore "$signing/release.p12" -alias browshelf-release -keyalg RSA -keysize 4096 -sigalg SHA256withRSA -validity 15000 -dname "CN=BrowShelf Release"
    and chmod 600 "$signing/release.p12"
    umask $oldmask
end
```

Use a unique high-entropy password stored in a password manager. Only use the local interactive prompts of JDK keytool and Android apksigner. Keep passwords out of command arguments, shell variables, history, Gradle files, npm configuration, CI, logs, chat and screenshots. Keep the PKCS12 file outside the project and any synced folders. The certificate subject becomes public.

Establish the trusted fingerprint directly from the keystore. Compare the displayed SHA-256 fingerprint with the DER digest, ignoring case and colons. Keep a separate authenticated copy of the fingerprint offline.

```fish
keytool -list -v -storetype PKCS12 -keystore "$signing/release.p12" -alias browshelf-release
if not test -e "$signing/release.der"
    keytool -exportcert -storetype PKCS12 -keystore "$signing/release.p12" -alias browshelf-release -file "$signing/release.der"
end
sha256sum "$signing/release.der"
```

Only after the two fingerprints agree, pin the public certificate. The pin is one lowercase 64-character hexadecimal digest. Never derive it from a candidate APK. Stop on any mismatch.

```fish
if test -s "$signing/release.der"; and not test -e "$signing/certificate.sha256"
    set digest (sha256sum "$signing/release.der" | cut -d ' ' -f 1)
    if string match -rq '^[0-9a-f]{64}$' -- "$digest"
        install -m 600 /dev/null "$signing/certificate.sha256"
        and printf '%s\n' "$digest" > "$signing/certificate.sha256"
    end
end
```

Keep two encrypted offline copies of the keystore, alias, certificate, fingerprint and recovery instructions in separate secure locations. Keep password recovery separate. Test a restore to an isolated account and compare the certificate before the first release and periodically thereafter. The local folder must be owned by you with mode 700, and the pin and keystore must be regular, unlinked files with mode 600. Symlink paths are rejected.

## Build and audit

Use a clean checkout and a neutral local username and Gradle cache path to avoid embedding a personal account name in native library strings. Keep the existing private key entirely outside the checkout. Verify the signed libraries for local path disclosure before publication.

Run one architecture at a time from the repository root. Gradle shares generated outputs. A failed command can leave a previously audited candidate in place. Never distribute that file as a fresh build.

```fish
npm run android:release:test
and npm run android:release
and npm run android:release:audit
and begin
    pushd dist/releases
    sha256sum -c BrowShelf-v0.1.0-arm64-v8a.apk.sha256
    popd
end
```

For another target, set `abi` to `arm64-v8a`, `armeabi-v7a`, `x86_64`, `x86` or `universal`. Universal contains all four ABIs. Add `--offline` after the npm separator to use cached Gradle dependencies.

```fish
set abi armeabi-v7a
npm run android:release -- --abi "$abi"
and npm run android:release:audit -- --abi "$abi"
```

The build checks Expo and Gradle metadata, clears only generated React release resources, builds an unsigned R8 release with the Expo development tools disabled, aligns it and invokes SDK apksigner interactively for APK signatures v2 and v3. Gradle receives no signing material. The build compares embedded Hermes bytes with the Gradle release bundle and promotes only verified files into `dist/releases/`. The build stages a `.licenses.txt` companion generated by `plugins/notices.js`. The audit requires byte equality between the generated document, the file inside the APK at `assets/third-party-licenses.txt` and the companion. It also compares the packaged WebP and JPEG bytes against the current source covers. Changing a notice after prebuild requires rebuilding the Android asset and APK.

The production audit checks the exact filename and adjacent `.apk.sha256`, signer, version, package, ABI, ELF headers, ZIP alignment, Hermes magic, launcher and theme resources, local covers, permissions, exported components, backup and network policy. Expo's disabled release stubs can remain. The DEX check flags unexpected named launcher/menu classes and cannot rule out all obfuscated code. Confirm offline launch and absence of developer UI on hardware.

A separate verifier needs only the independently authenticated pin at the same private path and the matching source revision. For a downloaded candidate, keep the original filename, checksum and matching license file together.

```fish
npm run android:release:audit -- --apk "$HOME/Downloads/BrowShelf-v0.1.0-arm64-v8a.apk"
```

## Keep the preview intact

Android checks the signing identity on updates to the same package. A higher version code cannot authorize a different unrelated key. The preview certificate has no signing lineage to the distribution certificate. Keep using `npm run android:preview` and `npm run android:audit` for preview updates. Never replace the preview pin. Use a separate clean emulator or device for release testing. Another profile on the same device can still share package identity constraints.

Inspect the installed base APK and candidate without installing anything. Compare the certificate SHA-256 lines, distinct from the SHA-256 hash of the whole APK.

```fish
set base (adb shell pm path com.browshelf.app | string trim | string match -r '^package:.*/base\.apk$' | string replace 'package:' '')
if test (count $base) -eq 1
    set copy (mktemp -d)
    and adb pull "$base" "$copy/installed.apk"
    and apksigner verify --verbose --print-certs "$copy/installed.apk"
end
apksigner verify --verbose --print-certs dist/releases/BrowShelf-v0.1.0-arm64-v8a.apk
```

Keep the original installation until the owner chooses a migration plan. The backup interface remains deferred. There is no supported automatic transfer. Manually recreate games and reminders on a separate device, or wait for a tested export/import path. Removing the preview can destroy its Library, reminders, statistics, preferences and WebView sessions. Do not clear storage. A copied APK does not contain the user's data.

## Future releases and incident response

- Reuse the same certificate, alias and package. Increase `expo.android.versionCode` in `app.json` for every public update. Set `expo.version` and mirror it with `npm version <version> --no-git-tag-version --ignore-scripts`. Confirm both lockfile root versions. Run prebuild, audits and the [release checklist](release-checklist.md). Test an update over the previous production build on disposable data.
- Losing the key or password without recovery can permanently prevent updates to independently distributed installations. Restore a verified backup. Do not silently replace the pin or assume Google Play can recover a self-managed key.
- Suspected compromise requires a distribution freeze. Isolate the workstation, preserve evidence, revoke affected repository access, assess exposed copies and warn users via a trusted channel. Investigate Android signing lineage and OS compatibility with a security reviewer before any rotation. Changing the keystore password cannot revoke a stolen key.
- Before any separately authorized GitHub release, review the exact files and recheck signatures and checksums. Attach each approved APK, matching checksum and corresponding `.licenses.txt` notice file. Publish the public certificate fingerprint through an independent trusted channel. Checksums alone can be replaced alongside files. Exclude keystores, Gradle outputs, local configuration, logs and build directories. Never upload key material to GitHub or use a preview as a public release.

References include [Android app signing and updates](https://developer.android.com/studio/publish/app-signing), [Android apksigner](https://developer.android.com/tools/apksigner) and [JDK 17 keytool](https://docs.oracle.com/en/java/javase/17/docs/specs/man/keytool.html).
