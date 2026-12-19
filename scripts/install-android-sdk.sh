#!/usr/bin/env bash
# Local CachyOS x86-64 setup. Never escalate or accept licences on the user's behalf.
set -euo pipefail
[[ "$(uname -sm)" == "Linux x86_64" && "$EUID" != 0 ]] || { echo 'Run as a regular user on Linux x86-64.' >&2; exit 1; }
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
if [[ ! -x "$JAVA_HOME/bin/javac" ]] || ! "$JAVA_HOME/bin/javac" -version 2>&1 | grep -q '^javac 17\.'; then
  echo 'Install jdk17-openjdk and set JAVA_HOME to its JDK directory.' >&2
  exit 1
fi
if [[ -n "${ANDROID_SDK_ROOT:-}" && "$ANDROID_SDK_ROOT" != "$ANDROID_HOME" ]]; then
  echo 'ANDROID_SDK_ROOT and ANDROID_HOME disagree.' >&2
  exit 1
fi
tools="$ANDROID_HOME/cmdline-tools/latest"
if [[ ! -x "$tools/bin/sdkmanager" ]]; then
  [[ ! -e "$tools" ]] || { echo "Inspect existing incomplete installation at $tools" >&2; exit 1; }
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  tmp="$(mktemp -d "$ANDROID_HOME/cmdline-tools/.bootstrap.XXXXXXXX")"
  trap 'rm -rf -- "$tmp"' EXIT
  curl --fail --location --proto '=https' --proto-redir '=https' --retry 2 \
    https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip -o "$tmp/tools.zip"
  printf '%s  %s\n' 7ec965280a073311c339e571cd5de778b9975026cfcbe79f2b1cdcb1e15317ee "$tmp/tools.zip" | sha256sum --check
  unzip -q "$tmp/tools.zip" -d "$tmp"
  mv -T "$tmp/cmdline-tools" "$tools"
fi
"$tools/bin/sdkmanager" --sdk_root="$ANDROID_HOME" --licenses
"$tools/bin/sdkmanager" --sdk_root="$ANDROID_HOME" --install platform-tools \
  'platforms;android-37.0' 'build-tools;37.0.0' 'ndk;27.1.12297006' 'cmake;3.30.5'
"$ANDROID_HOME/platform-tools/adb" version
