"""Assemble unsigned, sign on the maintainer's terminal and audit before promotion."""
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from apk_audit import MACHINES, ROOT, TOOLS, check
from release_config import (BUNDLE, CONFIG, GRADLE, OUTPUT, certificate, checksum,
                            filename, options, private, sidecar, unsigned_apk, verify,
                            license_bytes, license_file, verify_distribution)


def assemble(abi, offline):
    env = dict(os.environ, NODE_ENV="production")
    env.pop("BROWSHELF_METRO_HOST", None)
    subprocess.run(["npm", "run", "android:prepare"], cwd=ROOT, env=env, check=True)
    subprocess.run(["python3", "scripts/clean-react-release.py"], cwd=ROOT, check=True)
    folder = GRADLE / "outputs/apk/release"
    check(folder.resolve() == folder, "unexpected Gradle output path")
    (folder / "app-release-unsigned.apk").unlink(missing_ok=True)
    targets = ",".join(MACHINES) if abi == "universal" else abi
    command = ["./gradlew", ":app:assembleRelease", "--no-daemon",
               "-PbrowshelfLocalPreview=false", "-PbrowshelfProduction=true",
               f"-PreactNativeArchitectures={targets}",
               "-Pandroid.enableMinifyInReleaseBuilds=true",
               "-Pandroid.enableShrinkResourcesInReleaseBuilds=false",
               "-Pexpo.devlauncher.configureInRelease=false",
               "-Pexpo.devmenu.configureInRelease=false"]
    if offline:
        command.append("--offline")
    subprocess.run(command, cwd=ROOT / "android", env=env, check=True)
    return unsigned_apk(folder)


def sign(key, aligned, apk, terminal):
    subprocess.run([TOOLS / "apksigner", "sign", "--ks", key, "--ks-type", "PKCS12",
                    "--ks-key-alias", "browshelf-release",
                    "--v1-signing-enabled", "false", "--v2-signing-enabled", "true",
                    "--v3-signing-enabled", "true", "--v4-signing-enabled", "false",
                    "--out", apk, aligned], stdin=terminal, stdout=terminal,
                   stderr=terminal, check=True)


def main():
    args = options(build=True)
    pin = certificate()
    key = CONFIG / "release.p12"
    private(key)
    name = filename(args.abi)
    try:
        terminal = open("/dev/tty", "r+b", buffering=0)
    except OSError:
        raise SystemExit("Run signing locally in an interactive terminal.") from None
    with terminal:
        check(terminal.isatty(), "interactive signing terminal required")
        unsigned = assemble(args.abi, args.offline)
        os.umask(0o077)
        OUTPUT.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=OUTPUT) as tmp:
            aligned = Path(tmp) / "aligned.apk"
            apk = Path(tmp) / name
            subprocess.run([TOOLS / "zipalign", "-P", "16", "4", unsigned, aligned], check=True)
            # Keep all credential entry inside the SDK tool on its controlling terminal.
            sign(key, aligned, apk, terminal)
            sidecar(apk).write_bytes(checksum(apk))
            verify(apk, args.abi, pin, BUNDLE)
            license_file(apk).write_bytes(license_bytes())
            verify_distribution(apk)
            license_file(apk).replace(license_file(OUTPUT / name))
            apk.replace(OUTPUT / name)
            sidecar(apk).replace(sidecar(OUTPUT / name))
            print("Audited distribution candidate:", OUTPUT / name)


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError:
        raise SystemExit("Release step failed. No candidate promoted.") from None
