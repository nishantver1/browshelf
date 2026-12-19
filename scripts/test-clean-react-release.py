"""Exercise the actual preview cleanup against a disposable project tree."""
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
import unittest

clean = runpy.run_path(str(Path(__file__).with_name("clean-react-release.py")))["clean"]


class ReleaseCleanup(unittest.TestCase):
    def test_repeated_format_changes(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            res = root / "android/app/build/generated/res/react"
            saved = [root / "assets/covers/game.png", root / "node_modules/module",
                     root / "android/app/src/main/res/drawable/game.png",
                     res / "debug/game.png", root / ".gradle/cache"]
            for file in saved:
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_bytes(b"unchanged")
            for extension in ["png", "webp"]:
                game = res / f"release/drawable-mdpi/assets_covers_game.{extension}"
                game.parent.mkdir(parents=True)
                game.write_bytes(b"stale")
                clean(root)
                clean(root)
                self.assertFalse((res / "release").exists())
                for file in saved:
                    self.assertEqual(file.read_bytes(), b"unchanged")

    def test_rejects_redirected_parent(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "android").symlink_to(root)
            with self.assertRaises(RuntimeError):
                clean(root)


if __name__ == "__main__":
    unittest.main()
