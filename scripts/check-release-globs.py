"""Inspect the retained Android release maps against the audited APK. No signing."""
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
build = root / "android/app/build"
asset = "index.android.bundle"
version = json.loads((root / "app.json").read_text())["expo"]["version"]
apk = root / f"dist/releases/BrowShelf-v{version}-arm64-v8a.apk"
with ZipFile(apk) as archive:
    bundle = archive.read("assets/" + asset)
if not bundle or bundle != (build / "generated/assets/react/release" / asset).read_bytes():
    raise SystemExit("Missing or mismatched release bytecode")
print("Hermes SHA-256", hashlib.sha256(bundle).hexdigest())

packages = re.compile(r"(?:^|/)node_modules/(?:glob|minimatch|jest|@expo/fingerprint)(?:/|$)")
markers = re.compile(rb"minimatch|globSync|globIterate|globStream|globparts|braceExpandMax", re.I)
if markers.search(bundle):
    raise SystemExit("Review matching bytecode marker")


def sources(mapping):
    if "sections" in mapping:
        for section in mapping["sections"]:
            yield from sources(section["map"])
        return
    paths = mapping["sources"]
    contents = mapping["sourcesContent"]
    if not paths or len(paths) != len(contents):
        raise SystemExit("Incomplete map")
    yield from zip(paths, contents)


for folder, suffix in [("generated", ".map"), ("intermediates", ".packager.map")]:
    path = build / folder / "sourcemaps/react/release" / (asset + suffix)
    entries = list(sources(json.loads(path.read_text())))
    if not entries or not any("/node_modules/" in name for name, _ in entries):
        raise SystemExit("Missing dependency sources")
    for name, source in entries:
        if packages.search(name.replace("\\", "/")) or markers.search((source or "").encode()):
            raise SystemExit(f"Review matching source in {path.name} at {name}")
    print(path.name, len(entries), "sources checked")
print("No matching package paths or markers. Assumes maps from the same build.")
