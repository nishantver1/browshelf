"""Local production configuration. Only the SDK signer opens the keystore."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import stat

from apk_audit import DEFAULT, MACHINES, PACKAGE, ROOT, audit, check, check_pin, check_version, version_info

CONFIG = Path.home() / ".config/browshelf/release"
OUTPUT = ROOT / "dist/releases"
GRADLE = ROOT / "android/app/build"
BUNDLE = GRADLE / "generated/assets/react/release/index.android.bundle"


def options(build=False):
    parser = argparse.ArgumentParser()
    parser.add_argument("--abi", choices=[*MACHINES, "universal"], default=DEFAULT)
    if build:
        parser.add_argument("--offline", action="store_true")
    else:
        parser.add_argument("--apk", type=Path)
    return parser.parse_args()


def filename(abi):
    return f"BrowShelf-v{version_info()[0]}-{abi}.apk"


def private(path, directory=False):
    check(path.is_absolute() and path.resolve() == path and not path.is_relative_to(ROOT),
          "use a real path outside the repository")
    check(path.is_dir() if directory else path.is_file(), f"missing {path}, see docs/release-signing.md")
    info = path.stat()
    mode = 0o700 if directory else 0o600
    check(info.st_uid == os.getuid() and stat.S_IMODE(info.st_mode) == mode,
          f"check ownership and mode {mode:o} on {path}")
    if not directory:
        check(info.st_nlink == 1 and info.st_size > 0, f"empty or linked file at {path}")


def certificate(folder=CONFIG):
    private(folder, directory=True)
    path = folder / "certificate.sha256"
    private(path)
    check(path.stat().st_size <= 65, "expected a SHA-256 certificate fingerprint")
    pin = path.read_bytes().removesuffix(b"\n").decode("ascii", errors="replace")
    check_pin(pin)
    return pin


def unsigned_apk(folder):
    data = json.loads((folder / "output-metadata.json").read_text())
    check(data["applicationId"] == PACKAGE and data["variantName"] == "release" and
          len(data["elements"]) == 1, "unexpected Gradle variant")
    item = data["elements"][0]
    check_version(item["versionName"], item["versionCode"])
    check(item["outputFile"] == "app-release-unsigned.apk", "expected unsigned output")
    apk = folder / item["outputFile"]
    check(apk.is_file() and not apk.is_symlink(), "missing unsigned Gradle APK")
    return apk


def checksum(apk):
    with apk.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    return f"{digest}  {apk.name}\n".encode("ascii")


def sidecar(apk):
    return apk.with_suffix(".apk.sha256")


def verify(apk, abi, pin, bundle=None):
    check(apk.name == filename(abi), "unexpected artifact name")
    check(sidecar(apk).is_file() and sidecar(apk).read_bytes() == checksum(apk),
          "missing or mismatched APK checksum")
    check_pin(pin)
    audit(apk, abi, release_bundle=bundle, production_pin=pin)


def license_file(apk):
    return apk.with_suffix(".licenses.txt")


def license_bytes():
    import subprocess
    return subprocess.check_output(["node", "plugins/notices.js"], cwd=ROOT)


def verify_distribution(apk):
    """Require one identical offline and downloadable document and current covers."""
    import zipfile
    expected = license_bytes()
    with zipfile.ZipFile(apk) as archive:
        path = "assets/third-party-licenses.txt"
        check(path in archive.namelist() and archive.read(path) == expected,
              "missing or outdated offline notices, rebuild the APK")
        hashes = {hashlib.sha256(archive.read(name)).digest() for name in archive.namelist()
                  if name.startswith("res/") and name.endswith((".jpg", ".webp"))}
        for cover in (ROOT / "assets/covers").iterdir():
            if cover.suffix in (".jpg", ".webp"):
                check(hashlib.sha256(cover.read_bytes()).digest() in hashes,
                      "missing or outdated cover " + cover.name)
    check(license_file(apk).is_file() and license_file(apk).read_bytes() == expected,
          "missing or outdated license companion")
    print("Offline notices, distribution companion and current cover bytes passed.")
