"""Audit private previews only, including optional in-place update checks."""
import argparse
from pathlib import Path
from apk_audit import DEFAULT, MACHINES, audit, identity, check

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--abi", choices=[*MACHINES, "universal"], default=DEFAULT)
    parser.add_argument("--apk", type=Path)
    parser.add_argument("--bundle", type=Path, help="match the Gradle release Hermes output")
    parser.add_argument("--no-shrink", action="store_true", help="select the fallback output directory")
    parser.add_argument("installed", nargs="?", type=Path)
    args = parser.parse_args()
    out = Path("dist/previews")
    if args.no_shrink:
        out /= "unshrunk"
    preview_code = audit(args.apk or out / f"browshelf-{args.abi}.apk", args.abi, args.bundle)
    if args.installed:
        _, installed_code = identity(args.installed)
        check(preview_code >= installed_code, "installed app is newer, do not downgrade")
        print("Installed APK package, signer and version allow an in-place update.")
