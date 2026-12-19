"""Discard only Metro's Android release resources before a Gradle preview."""
from pathlib import Path
import shutil


def clean(project):
    target = project.resolve()
    for part in ("android", "app", "build", "generated", "res", "react", "release"):
        target /= part
        if target.is_symlink():
            raise RuntimeError(f"Refusing to traverse a symbolic link at {target}")
        if not target.exists():
            return
        if not target.is_dir():
            raise RuntimeError(f"Expected a generated directory at {target}")
    shutil.rmtree(target)


if __name__ == "__main__":
    clean(Path(__file__).resolve().parents[1])
