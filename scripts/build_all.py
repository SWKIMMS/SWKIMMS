"""Regenerate the static assets and the README. (The hero is live, served by worker/.)

    python3 scripts/build_all.py        # needs node (keys) and fontTools (font subsets)
"""
import subprocess

import plates
import readme
from common import ASSETS, ROOT, add_fonts


def keys() -> None:
    subprocess.run(["node", str(ROOT / "worker" / "build-keys.mjs")], check=True)
    for path in sorted(ASSETS.glob("key-*.svg")):
        path.write_text(add_fonts(path.read_text()))
        print(f"  {path.relative_to(ROOT)}  {path.stat().st_size / 1024:.0f} KB")


def main() -> None:
    keys()
    plates.main()
    readme.main()


if __name__ == "__main__":
    main()
