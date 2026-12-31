#!/usr/bin/env python3
"""A version from start to end (docs/releasing.md).

    python3 scripts/release.py prepare 2.4.0        write the version into all files and close the changelog
    python3 scripts/release.py notes v2.4.0         check a tag against the files and print its notes
"""

import datetime
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = re.compile(r"\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?")
# File, and the places in it. The bot reads bot/package.json; the number in settings.py is only for a missing file.
PLACES = {
    "frontend/package.json": r'\A(\{\s*"name": "[^"]+",\s*"version": ")[^"]+',
    "frontend/package-lock.json": r'("name": "vectobeat-frontend",\s*"version": ")[^"]+',
    "bot/package.json": r'\A(\{\s*"name": "[^"]+",\s*"version": ")[^"]+',
    "bot/src/configs/settings.py": r'(VERSION = "|_pkg\.get\("version", ")[^"]+',
}


def read(root: Path, name: str) -> str:
    return (root / name).read_text(encoding="utf-8")


def prepare(root: Path, version: str, day: str) -> None:
    changelog = read(root, "CHANGELOG.md")
    if f"## [{version}]" in changelog:
        raise SystemExit(f"The changelog already has a section {version}.")
    head = "## [Unreleased]\n"
    if not section(changelog, "Unreleased"):
        raise SystemExit("There is nothing under [Unreleased].")
    written = {"CHANGELOG.md": changelog.replace(head, f"{head}\n## [{version}] - {day}\n", 1)}
    for name, pattern in PLACES.items():
        text, count = re.subn(pattern, lambda found: found[1] + version, read(root, name))
        if not count:
            raise SystemExit(f"No version found in {name}.")
        written[name] = text
    # Only once everything fits.
    for name, text in written.items():
        (root / name).write_text(text, encoding="utf-8")


def section(changelog: str, name: str) -> str:
    found = re.search(rf"^## \[{re.escape(name)}\][^\n]*\n(.*?)(?=^## \[|\Z)", changelog, re.M | re.S)
    return found[1].strip() if found else ""


def notes(root: Path, tag: str) -> str:
    version = tag.removeprefix("v")
    wrong = [name for name in ("frontend/package.json", "bot/package.json") if json.loads(read(root, name))["version"] != version]
    if wrong:
        raise SystemExit(f"The tag says {version}, but not {' and '.join(wrong)}. Run: python3 scripts/release.py prepare {version}")
    text = section(read(root, "CHANGELOG.md"), version)
    if not text:
        raise SystemExit(f"The changelog has no section {version}.")
    return f"{text}\n\n### Check this release\n\nHow to verify checksums, signature and images: README, \"Check a release\".\n"


if __name__ == "__main__":
    task, wanted = sys.argv[1:3] if len(sys.argv) == 3 else ("", "")
    if task not in {"prepare", "notes"} or not VERSION.fullmatch(wanted.removeprefix("v")):
        raise SystemExit(__doc__)
    if task == "prepare":
        prepare(ROOT, wanted.removeprefix("v"), datetime.date.today().isoformat())
    else:
        print(notes(ROOT, wanted))
