"""No key creation, credential entry or device access."""
import importlib
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import shutil

import apk_audit as audit
import release_config as release

build = importlib.import_module("build-release")
PIN = "ab" * 32
REPORT = f"""Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): true
Number of signers: 1
V3 Signer: certificate DN: CN=BrowShelf Release
V3 Signer: certificate SHA-256 digest: {PIN}
"""
PREVIEW = audit.ROOT / "dist/previews/browshelf-arm64-v8a.apk"


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name).resolve()
        self.pin = self.folder / "certificate.sha256"
        self.apk = self.folder / release.filename(audit.DEFAULT)

    def test_distribution_assets(self):
        from zipfile import ZipFile
        document = release.license_bytes()
        self.assertIn(b"Apache License", document)
        self.assertIn(b"AndroidX", document)
        def write(text, omit=None):
            with ZipFile(self.apk, "w") as archive:
                archive.writestr("assets/third-party-licenses.txt", text)
                for cover in (audit.ROOT / "assets/covers").iterdir():
                    if cover.name != omit:
                        archive.write(cover, "res/" + cover.name)
        write(document)
        with self.assertRaisesRegex(SystemExit, "companion"):
            release.verify_distribution(self.apk)
        release.license_file(self.apk).write_bytes(document)
        release.verify_distribution(self.apk)
        write(document, "word-puzzle.jpg")
        with self.assertRaisesRegex(SystemExit, "cover"):
            release.verify_distribution(self.apk)
        write(b"outdated")
        with self.assertRaisesRegex(SystemExit, "offline notices"):
            release.verify_distribution(self.apk)

    def test_build_variants(self):
        for abi in (*audit.MACHINES, "universal"):
            with patch.object(build, "GRADLE", self.folder), patch.object(build, "unsigned_apk"), \
                    patch.object(subprocess, "run") as run:
                build.assemble(abi, offline=True)
                self.assertEqual(run.call_count, 3)
                self.assertIn("scripts/clean-react-release.py", run.call_args_list[1].args[0])
                flags = run.call_args.args[0]
                targets = ",".join(audit.MACHINES) if abi == "universal" else abi
                self.assertIn("-PreactNativeArchitectures=" + targets, flags)
                self.assertIn("-PbrowshelfProduction=true", flags)
                self.assertIn("-PbrowshelfLocalPreview=false", flags)
                self.assertIn("-Pandroid.enableMinifyInReleaseBuilds=true", flags)
                self.assertIn("-Pexpo.devlauncher.configureInRelease=false", flags)
                self.assertIn("-Pexpo.devmenu.configureInRelease=false", flags)
                self.assertEqual(run.call_args.kwargs["env"]["NODE_ENV"], "production")

    def test_signing_failure_stops_without_retry(self):
        with patch.object(subprocess, "run", side_effect=subprocess.CalledProcessError(1, "sign")) as run:
            with self.assertRaises(subprocess.CalledProcessError):
                build.sign(self.folder / "release.p12", "aligned.apk", self.apk, None)
            run.assert_called_once()
            self.assertTrue(run.call_args.kwargs["check"])
            command = run.call_args.args[0]
            self.assertNotIn("--ks-pass", command)
            self.assertNotIn("--key-pass", command)
            self.assertIn("browshelf-release", command)
            self.assertFalse(self.apk.exists())

    def test_private_config(self):
        with self.assertRaises(SystemExit):
            release.certificate(self.folder)
        self.pin.write_text(PIN + "\n")
        self.pin.chmod(0o600)
        self.assertEqual(release.certificate(self.folder), PIN)
        self.pin.chmod(0o644)
        with self.assertRaises(SystemExit):
            release.certificate(self.folder)
        self.pin.chmod(0o600)
        self.folder.chmod(0o755)
        with self.assertRaises(SystemExit):
            release.certificate(self.folder)

    def test_invalid_key_files(self):
        key = self.folder / "release.p12"
        with self.assertRaises(SystemExit):
            release.private(key)
        key.touch(mode=0o600)
        with self.assertRaises(SystemExit):
            release.private(key)
        key.unlink()
        self.pin.write_text(PIN)
        self.pin.chmod(0o600)
        key.symlink_to(self.pin)
        with self.assertRaises(SystemExit):
            release.private(key)

    def test_untrusted_pin(self):
        for pin in (audit.EXPECTED, "", "x" * 64, PIN + "1"):
            with self.assertRaises(SystemExit):
                audit.check_pin(pin)

    def test_production_signature_policy(self):
        audit.check_signer(REPORT, PIN)
        for report in (REPORT.replace("true", "false"), REPORT.replace("signers: 1", "signers: 2"),
                       REPORT.replace("BrowShelf Release", "Android Debug"),
                       REPORT.replace(PIN, audit.EXPECTED), REPORT.replace(PIN, "c" * 64)):
            with self.assertRaises(SystemExit):
                audit.check_signer(report, PIN)
        with self.assertRaises(SystemExit):
            audit.check_signer(REPORT, None)

    def test_metadata(self):
        name, code = audit.version_info()
        for abi in (*audit.MACHINES, "universal"):
            self.assertEqual(release.filename(abi), f"BrowShelf-v{name}-{abi}.apk")
        for pair in ((name, code - 1), (name + ".1", code)):
            with self.assertRaises(SystemExit):
                audit.check_version(*pair)
        apk = self.folder / "app-release-unsigned.apk"
        apk.touch()
        item = dict(versionName=name, versionCode=code, outputFile=apk.name)
        data = dict(applicationId=audit.PACKAGE, variantName="release", elements=[item])
        metadata = self.folder / "output-metadata.json"
        metadata.write_text(json.dumps(data))
        self.assertEqual(release.unsigned_apk(self.folder), apk)
        item["outputFile"] = "app-release.apk"
        metadata.write_text(json.dumps(data))
        with self.assertRaises(SystemExit):
            release.unsigned_apk(self.folder)

    def test_checksum_and_name(self):
        self.apk.write_bytes(b"fixture")
        with patch.object(release, "audit") as inspect:
            with self.assertRaises(SystemExit):
                release.verify(self.apk, audit.DEFAULT, PIN)
            release.sidecar(self.apk).write_bytes(release.checksum(self.apk))
            release.verify(self.apk, audit.DEFAULT, PIN)
            with self.assertRaises(SystemExit):
                release.verify(self.apk, "universal", PIN)
            self.apk.write_bytes(b"changed")
            with self.assertRaises(SystemExit):
                release.verify(self.apk, audit.DEFAULT, PIN)
            inspect.assert_called_once_with(self.apk, audit.DEFAULT, release_bundle=None, production_pin=PIN)

    def test_dev_components_and_brand(self):
        audit.check_dex(b"Lexpo/modules/devmenu/DevMenuPackage;")
        with self.assertRaises(SystemExit):
            audit.check_dex(b"Lexpo/modules/devlauncher/DevLauncherActivity;")
        with self.assertRaises(SystemExit):
            audit.check_brand("", "application-label:'BrowShelf'\nsdkVersion:'24'")

    @unittest.skipUnless(PREVIEW.is_file(), "optional real ARM64 preview")
    def test_existing_apk(self):
        shutil.copyfile(PREVIEW, self.apk)
        release.sidecar(self.apk).write_bytes(release.checksum(self.apk))
        with self.assertRaisesRegex(SystemExit, "debug signer"):
            release.verify(self.apk, audit.DEFAULT, PIN)
        # Exercise actual Android SDK resource, manifest, ELF and alignment checks.
        # Simulate only the production signer and updated version fields.
        real = audit.run

        def simulate(*args):
            if args[0].name == "apksigner":
                return REPORT
            result = real(*args)
            if args[1] == "manifest":
                manifest = audit.ET.fromstring(result)
                version, code = audit.version_info()
                manifest.set(audit.A + "versionName", version)
                manifest.set(audit.A + "versionCode", str(code))
                return audit.ET.tostring(manifest)
            return result

        with patch.object(audit, "run", simulate):
            release.verify(self.apk, audit.DEFAULT, PIN)
            with self.assertRaisesRegex(SystemExit, "expected .*x86"):
                audit.audit(self.apk, "x86", production_pin=PIN)


if __name__ == "__main__":
    unittest.main(verbosity=2)
