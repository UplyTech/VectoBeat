#!/usr/bin/env python3
"""A version from start to end (docs/releasing.md).

    python3 scripts/release.py prepare 3.0.0        write the version into all files and close the changelog
    python3 scripts/release.py notes v3.0.0         check a tag against the files and print its notes
    python3 scripts/release.py next                 print "version=3.0.0" if there is something new, otherwise "version="
"""

import datetime
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = re.compile(r"\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?")
# File, and the places in it. The bot reads bot/package.json.
PLACES = {
    "frontend/package.json": r'\A(\{\s*"name": "[^"]+",\s*"version": ")[^"]+',
    "frontend/package-lock.json": r'("name": "vectobeat-frontend",\s*"version": ")[^"]+',
    "bot/package.json": r'\A(\{\s*"name": "[^"]+",\s*"version": ")[^"]+',
    "CITATION.cff": r'(?m)(^version: )\S+',
}


def read(root: Path, name: str) -> str:
    return (root / name).read_text(encoding="utf-8")


# Nobody who runs VectoBeat notices a change in here.
QUIET = (":!docs", ":!.github", ":!e2e", ":!load", ":!CHANGELOG.md", ":!*.md")


def following(version: str, changes: str) -> str:
    """The next version: the first number if somebody has to change something by hand, the middle one for new things, the last one for corrections."""
    first, middle, last = (int(part) for part in version.split("."))
    if re.search(r"^### Breaking", changes, re.M):
        return f"{first + 1}.0.0"
    return f"{first}.{middle + 1}.0" if re.search(r"^### Added", changes, re.M) else f"{first}.{middle}.{last + 1}"


def lines_of_git(root: Path, *words: str) -> list[str]:
    return subprocess.run(["git", "-C", str(root), *words], check=True, capture_output=True, text=True).stdout.splitlines()


def upcoming(root: Path, git=lines_of_git) -> str:
    """The next version, or nothing if there is nothing new since the last one."""
    tags = [tag for tag in git(root, "tag", "--list", "v*") if re.fullmatch(r"v\d+\.\d+\.\d+", tag)]
    written = json.loads(read(root, "frontend/package.json"))["version"].split("-")[0]
    highest = max([written, *(tag[1:] for tag in tags)], key=lambda name: tuple(int(part) for part in name.split(".")))
    changes = section(read(root, "CHANGELOG.md"), "Unreleased")
    tag = f"v{highest}"
    if tag in tags and not git(root, "log", "--oneline", f"{tag}..HEAD", "--", ".", *QUIET):
        return ""
    return following(highest, changes)


def prepare(root: Path, version: str, day: str) -> None:
    changelog = read(root, "CHANGELOG.md")
    if f"## [{version}]" in changelog:
        raise SystemExit(f"The changelog already has a section {version}.")
    head = "## [Unreleased]\n"
    if not section(changelog, "Unreleased"):
        # Updates of packages come without an entry of their own.
        changelog = changelog.replace(head, f"{head}\n### Changed\n\n- Updated packages and small corrections.\n", 1)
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
    if sys.argv[1:] == ["next"]:
        print(f"version={upcoming(ROOT)}")
        raise SystemExit(0)
    task, wanted = sys.argv[1:3] if len(sys.argv) == 3 else ("", "")
    if task not in {"prepare", "notes"} or not VERSION.fullmatch(wanted.removeprefix("v")):
        raise SystemExit(__doc__)
    if task == "prepare":
        prepare(ROOT, wanted.removeprefix("v"), datetime.date.today().isoformat())
    else:
        print(notes(ROOT, wanted))
