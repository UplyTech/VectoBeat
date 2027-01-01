"""Keeps the files of this repository small enough to read.

    python3 scripts/check_file_sizes.py

Code has at most 150 lines a file, texts and data at most 250 kB. Pictures, films, sounds and fonts do not
count. What is larger for a reason stands in ALLOWED, with the reason. An entry that is no longer needed is
reported as well, so that the list stays honest.
"""

from __future__ import annotations

import fnmatch
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAX_LINES = 150
MAX_BYTES = 250_000

CODE = {".py", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".css", ".sh", ".yml", ".yaml", ".prisma", ".toml", ".sql", ".html"}
CODE_NAMES = {"Dockerfile", "Makefile"}
MEDIA = {".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".ico", ".svg", ".mp4", ".webm", ".mp3", ".ogg", ".wav", ".woff", ".woff2", ".ttf", ".otf", ".pdf", ".glb"}

ALLOWED = {
    "frontend/package-lock.json": "written by npm",
    "frontend/prisma/migrations/*/migration.sql": "a migration that has run must never change",
    "frontend/prisma/history/*/migration.sql": "a migration that has run must never change",
}


# .dockerignore leaves these folders out, so code in them would be missing in the images.
LEFT_OUT = {"build", "dist", "out", "env", "venv", "coverage", "htmlcov"}


def tracked() -> list[str]:
    listed = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout.decode()
    return [name for name in listed.split("\0") if name and (ROOT / name).is_file()]


def problem(name: str) -> str | None:
    """What is wrong with a file, or None."""
    path = ROOT / name
    if name.startswith(("bot/", "frontend/")) and LEFT_OUT & set(path.relative_to(ROOT).parts[:-1]):
        return "the images leave out folders with this name"
    if path.suffix.lower() in MEDIA:
        return None
    if path.suffix.lower() in CODE or path.name in CODE_NAMES:
        lines = len(path.read_bytes().splitlines())
        return f"{lines} lines, at most {MAX_LINES}" if lines > MAX_LINES else None
    size = path.stat().st_size
    return f"{size // 1000} kB, at most {MAX_BYTES // 1000}" if size > MAX_BYTES else None


def main() -> int:
    used: set[str] = set()
    found: list[str] = []
    for name in tracked():
        what = problem(name)
        if what is None:
            continue
        reason = next((pattern for pattern in ALLOWED if fnmatch.fnmatch(name, pattern)), None)
        if reason:
            used.add(reason)
        else:
            found.append(f"{name}: {what}")
    found += [f"{pattern}: no longer too large, remove it from ALLOWED" for pattern in ALLOWED if pattern not in used]
    for line in found:
        print(line)
    print(f"{len(found)} to do" if found else "Every file is small enough.")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
