"""Inspect the signed binary, independently of prebuild and Gradle source settings."""
import json
import hashlib
import os
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET
import zipfile

SDK = Path(os.environ.get("ANDROID_HOME", Path.home() / "Android/Sdk"))
TOOLS = SDK / "build-tools/37.0.0"
ANALYZER = SDK / "cmdline-tools/latest/bin/apkanalyzer"
MACHINES = {"armeabi-v7a": (1, 40), "arm64-v8a": (2, 183), "x86": (1, 3), "x86_64": (2, 62)}
DEFAULT = "arm64-v8a"
PACKAGE = "com.browshelf.app"
# Public certificate fingerprint from the Phase 6.1 development APK.
EXPECTED = "fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c"
A = "{http://schemas.android.com/apk/res/android}"


def run(*args):
    return subprocess.check_output(args, text=True)


def check(condition, reason):
    if not condition:
        raise SystemExit("APK check failed: " + reason)


ROOT = Path(__file__).resolve().parents[1]


def version_info():
    expo = json.loads((ROOT / "app.json").read_text())["expo"]
    version, code = expo["version"], expo["android"]["versionCode"]
    check(expo["android"]["package"] == PACKAGE and expo["name"] == "BrowShelf", "identity drift")
    check(re.fullmatch(r"\d+\.\d+\.\d+", version) and type(code) is int and
          0 < code <= 2100000000, "invalid Android version")
    lock = json.loads((ROOT / "package-lock.json").read_text())
    for meta in (json.loads((ROOT / "package.json").read_text()), lock, lock["packages"][""]):
        check(meta["version"] == version, "package metadata differs from Expo")
    return version, code


def check_pin(pin):
    check(re.fullmatch("[a-f0-9]{64}", pin) and pin != EXPECTED, "invalid or preview certificate pin")


def check_signer(report, production_pin):
    certificates = set(re.findall(r"certificate SHA-256 digest: ([0-9a-f]+)", report))
    if production_pin is not None:
        check_pin(production_pin)
        check(EXPECTED not in certificates and "android debug" not in report.lower(), "debug signer")
        check(re.search(r"^Number of signers: 1$", report, re.M), "expected one signer")
        for scheme in ("v2", "v3"):
            check(re.search(r"^Verified using " + scheme + r" scheme .*: true$", report, re.M),
                  "missing " + scheme + " signature")
    check(certificates == {production_pin if production_pin is not None else EXPECTED},
          "unexpected signer, keep the installed app")
    print("Signer SHA-256:", sorted(certificates))


def identity(path, production_pin=None):
    check(path.is_file(), f"Missing APK at {path}")
    check_signer(run(TOOLS / "apksigner", "verify", "--verbose", "--print-certs", path), production_pin)
    manifest = ET.fromstring(run(ANALYZER, "manifest", "print", path))
    check(manifest.get("package") == PACKAGE, "package name changed")
    code = int(manifest.get(A + "versionCode"))
    print("Version code:", code)
    return manifest, code


def check_version(name, code):
    check((name, code) == version_info(), "version differs from app.json")


def check_brand(resources, badging):
    check("application-label:'BrowShelf'" in badging and "sdkVersion:'24'" in badging,
          "unexpected label or minimum SDK")
    for asset in ("mipmap/ic_launcher", "mipmap/ic_launcher_foreground", "mipmap/ic_launcher_round",
                  "mipmap/ic_launcher_monochrome", "drawable/browshelf_launch", "drawable/browshelf_monogram",
                  "drawable/browshelf_wordmark", "drawable/assets_branding_inlinedark",
                  "drawable/assets_branding_inlinelight"):
        check(f":{asset}:" in resources, "missing " + asset)
    for part, colors in {"shelf": ("ff7625c5", "ffc9b6ff"), "brow": ("ff19151f", "ffffffff"),
                         "background": ("ffffffff", "ff141218")}.items():
        for color in colors:
            check(re.search(f":color/bs_{part}: .*d=0x" + color, resources), "unexpected brand palette")


def check_dex(data):
    # Expo includes two inert package registrations in its disabled release variants.
    names = set(re.findall(rb"Lexpo/modules/dev(?:launcher|menu)/[a-zA-Z0-9_$/]+;", data))
    check(names <= {b"Lexpo/modules/devlauncher/DevLauncherPackage;",
                    b"Lexpo/modules/devmenu/DevMenuPackage;"}, "development implementation in DEX")


def audit(path, abi, release_bundle=None, production_pin=None):
    manifest, code = identity(path, production_pin)
    if production_pin is not None:
        check_version(manifest.get(A + "versionName"), code)
    check(code >= 1, "version code below development baseline")
    with path.open("rb") as stream:
        print(f"{path} ({path.stat().st_size / 1048576:.2f} MiB)")
        print("APK SHA-256:", hashlib.file_digest(stream, "sha256").hexdigest())
    with zipfile.ZipFile(path) as archive:
        files = archive.namelist()
        check(not any("devlauncher" in n.lower() or "devmenu" in n.lower() for n in files),
              "development files")
        if production_pin is not None:
            dex = [n for n in files if re.fullmatch(r"classes[0-9]*\.dex", n)]
            check(dex, "missing Android bytecode")
            for name in dex:
                check_dex(archive.read(name))
        abis = {name.split('/')[1] for name in files if name.startswith('lib/') and name.endswith('.so')}
        print("ABIs:", sorted(abis))
        expected = set(MACHINES) if abi == "universal" else {abi}
        check(abis == expected, f"expected {sorted(expected)}")
        check(len(files) == len(set(files)), "duplicate archive paths")
        for arch in abis:
            libs = {name.split("/")[-1] for name in files if name.startswith(f"lib/{arch}/")}
            check({"libreactnative.so", "libhermesvm.so", "libappmodules.so", "libexpo-sqlite.so",
                   "libexpo-modules-core.so", "libjsi.so"} <= libs, "missing runtime libraries")
            for lib in libs:
                with archive.open(f"lib/{arch}/{lib}") as stream:
                    header = stream.read(20)
                check(len(header) == 20 and header[:4] == b"\x7fELF" and header[5] == 1 and
                      (header[4], int.from_bytes(header[18:20], "little")) == MACHINES[arch],
                      f"unexpected ELF architecture in {arch}/{lib}")
        bundle = "assets/index.android.bundle"
        check(bundle in files, "no embedded bundle")
        bytecode = archive.read(bundle)
        check(bytecode.startswith(bytes.fromhex("c61fbc03c103191f")), "expected Hermes bytecode")
        if release_bundle:
            check(release_bundle.is_file() and bytecode == release_bundle.read_bytes(),
                  "bundle differs from Gradle release output")
        print("Hermes SHA-256:", hashlib.sha256(bytecode).hexdigest())

    run(TOOLS / "zipalign", "-c", "-P", "16", "4", path)
    app = manifest.find("application")
    permissions = {e.get(A + "name") for e in manifest if e.tag.startswith("uses-permission")}
    print("Permissions:", *sorted(permissions), sep="\n  ")
    exports = {}
    components = {}
    for entry in app:
        if entry.tag in ("activity", "activity-alias", "service", "provider", "receiver"):
            name = entry.get(A + "name")
            components[name] = entry
            exported = entry.get(A + "exported")
            check(exported in (None, "false", "true"), "ambiguous export")
            if exported == "true" or (exported is None and entry.find("intent-filter") is not None):
                exports[name] = entry.get(A + "permission")
    print("Exported components and required permissions:", exports)
    check(app.get(A + "debuggable", "false") == "false", "debuggable APK")
    check(app.get(A + "testOnly", "false") == "false", "test-only APK")
    check(app.get(A + "allowBackup") == "false", "backup enabled")
    check(app.get(A + "usesCleartextTraffic") == "false", "cleartext enabled")
    required = {"android.permission." + name for name in (
        "INTERNET", "POST_NOTIFICATIONS", "VIBRATE", "RECEIVE_BOOT_COMPLETED")}
    allowed = required | {"android.permission.ACCESS_NETWORK_STATE",
                          PACKAGE + ".DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}
    check(required <= permissions <= allowed, "missing or unexpected permissions")
    main = PACKAGE + ".MainActivity"
    check(main in exports and exports[main] is None, "launcher missing or restricted")
    for name, permission in exports.items():
        if name != main:
            check(name == "androidx.profileinstaller.ProfileInstallReceiver" and
                  permission == "android.permission.DUMP", "unexpected export " + name)
    schemes = {e.get(A + "scheme") for e in app.iter("data") if A + "scheme" in e.attrib}
    check(schemes == {"browshelf"}, "unexpected schemes " + str(schemes))
    check(any(e.get(A+"name") == "android.intent.category.LAUNCHER"
              for e in components[main].iter("category")), "missing launcher category")
    check(not any("devlauncher" in n.lower() or "devmenu" in n.lower() or
                  "FirebaseMessagingService" in n or "FirebaseInitProvider" in n or
                  "FirebaseInstanceIdReceiver" in n for n in components), "development or push component")
    prefix = "expo.modules.notifications.service."
    for name in ("NotificationsService", "NotificationForwarderActivity"):
        component = components.get(prefix + name)
        check(component is not None and component.get(A + "exported") == "false", name)
    actions = {e.get(A+"name") for e in components[prefix+"NotificationsService"].iter("action")}
    check({"android.intent.action.BOOT_COMPLETED", "android.intent.action.MY_PACKAGE_REPLACED"} <= actions,
          "missing notification restoration actions")
    metadata = {e.get(A+"name"): e for e in app.findall("meta-data")}
    check("expo.modules.notifications.default_notification_icon" in metadata, "missing notification icon")
    check("expo.modules.updates.ENABLED" in metadata and
          metadata["expo.modules.updates.ENABLED"].get(A+"value") == "false", "remote updates enabled")

    ref = app.get(A+"networkSecurityConfig", "").removeprefix("@ref/")
    check(re.fullmatch("0x[0-9a-fA-F]+", ref), "missing network policy reference")
    resources = run(TOOLS / "aapt", "dump", "--values", "resources", path)
    if production_pin is not None:
        check_brand(resources, run(TOOLS / "aapt", "dump", "badging", path))
    covers = set(re.findall(r":drawable/assets_covers_([a-z0-9_]+):", resources))
    check(len(covers) == 14, "expected all 14 local covers")
    check("fonts_materialicons:" in resources, "missing Material Icons")
    paths = re.findall(r"resource " + ref + r' [^\n]+\n\s+\(string\d+\) "([^"]+)"', resources)
    check(len(paths) == 1, "cannot resolve unique compiled network policy")
    policy = ET.fromstring(run(ANALYZER, "resources", "xml", "--file", paths[0], path))
    check(policy.find("base-config[@cleartextTrafficPermitted='false']") is not None and
          len(policy) == 1, "release network policy has exceptions")
    print("Private preview checks passed." if production_pin is None else "Production APK signature and binary checks passed.")
    return code


