#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export NODE_ENV=production
unset BROWSHELF_METRO_HOST

abi=arm64-v8a
minify=true
gradle=()
while (($#)); do
  case "$1" in
    --abi) abi=${2:?specify an ABI or universal}; shift ;;
    --no-shrink) minify=false ;;
    --offline|--no-daemon|--stacktrace|--max-workers=*) gradle+=("$1") ;;
    *) echo "Unsupported preview option: $1" >&2; exit 2 ;;
  esac
  shift
done
case "$abi" in
  universal) architectures=armeabi-v7a,arm64-v8a,x86,x86_64 ;;
  arm64-v8a|armeabi-v7a|x86|x86_64) architectures=$abi ;;
  *) echo "Unsupported ABI: $abi" >&2; exit 2 ;;
esac
out=dist/previews
if [[ "$minify" == false ]]; then out+=/unshrunk; fi
mkdir -p "$out"
artifact="$out/browshelf-$abi.apk"
tmp=$(mktemp -d "$out/.pending.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
npm run android:prepare
# Metro can leave the old extension behind when an asset changes format.
python3 scripts/clean-react-release.py
(cd android && ./gradlew :app:assembleRelease "${gradle[@]}" \
  -PbrowshelfLocalPreview=true "-PreactNativeArchitectures=$architectures" \
  "-Pandroid.enableMinifyInReleaseBuilds=$minify" \
  -Pandroid.enableShrinkResourcesInReleaseBuilds=false \
  -Pexpo.devlauncher.configureInRelease=false -Pexpo.devmenu.configureInRelease=false)
cp android/app/build/outputs/apk/release/app-release.apk "$tmp/preview.apk"
python3 scripts/audit-preview.py --abi "$abi" --apk "$tmp/preview.apk" \
  --bundle android/app/build/generated/assets/react/release/index.android.bundle
mv "$tmp/preview.apk" "$artifact"
echo "Audited private preview: $artifact"
