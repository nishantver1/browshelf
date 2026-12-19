#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Use the Kotlin compiler already distributed with the Android Gradle wrapper.
dist=$(sed -n 's|^distributionUrl=.*/\(gradle-.*\)-bin.zip$|\1|p' android/gradle/wrapper/gradle-wrapper.properties)
libs=("${GRADLE_USER_HOME:-$HOME/.gradle}/wrapper/dists/$dist-bin"/*/"$dist/lib")
lib=${libs[0]}
if [[ ! -d "$lib" ]]; then
  echo 'Initialize the Android Gradle wrapper first.' >&2
  exit 1
fi
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
stdlib=("$lib"/kotlin-stdlib-*.jar)
java -cp "$lib/*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler \
  -no-stdlib -no-reflect -classpath "${stdlib[0]}" -d "$out" \
  native/blocking/{NetworkPolicy,FilterRules,FilterStore,BlockCounters}.kt native/catalogs/AddressPolicy.kt native/tests/*.kt
java -cp "$out:${stdlib[0]}" com.browshelf.app.blocking.NetworkPolicyTestKt
if [[ "${1:-}" == "--benchmark" ]]; then
  java -cp "$out:${stdlib[0]}" com.browshelf.app.blocking.Benchmark
fi
