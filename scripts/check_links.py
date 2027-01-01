"""Every link between the files of the repository has to lead somewhere.

    python3 scripts/check_links.py

Looks at the Markdown files outside of the blog. Addresses on the internet are not called: they can be away for
a moment without anybody here having done something wrong.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
LINK = re.compile(r"\]\(\s*<?([^)\s>]+)|(?:href|src)=\"([^\"]+)\"")
CODE = re.compile(r"```.*?```|`[^`\n]*`", re.S)
NAMED = re.compile(r"`((?:bot|frontend|scripts|docs|e2e|load|\.github)/[\w./\[\]()-]+\.\w{2,5})`")
# Links in the articles are addresses of the website, and the archive is a copy of what others have written.
LEFT_OUT = ("frontend/content/", "docs/archiv/")


def anchors(text: str) -> set[str]:
    """The names GitHub gives to headings."""
    found: set[str] = set()
    for title in re.findall(r"^#{1,6}\s+(.+?)\s*#*$", re.sub(r"```.*?```", "", text, flags=re.S), re.M):
        plain = re.sub(r"\[([^\]]*)\]\([^)]*\)|[`*]", r"\1", title).lower()
        name = re.sub(r"[^\w\- ]", "", plain).replace(" ", "-")
        found.add(name if name not in found else f"{name}-1")
    return found


def gone(text: str, root: Path) -> list[str]:
    """Files that are named in the text, but have moved."""
    return [name for name in NAMED.findall(re.sub(r"```.*?```", "", text, flags=re.S)) if not (root / name).exists()]


def broken(path: Path, root: Path = ROOT) -> list[str]:
    text = path.read_text(encoding="utf-8")
    wrong = [f"{path.relative_to(root)}: {name} is not there" for name in gone(text, root)]
    for pair in LINK.findall(CODE.sub("", text)):
        link = unquote(pair[0] or pair[1])
        if re.match(r"[a-z][a-z0-9+.-]*:|//", link, re.I):
            continue
        name, _, anchor = link.partition("#")
        target = (root / name.lstrip("/") if name.startswith("/") else path.parent / name) if name else path
        if not target.exists():
            wrong.append(f"{path.relative_to(root)}: {link} is not there")
        elif anchor and target.suffix == ".md" and anchor not in anchors(target.read_text(encoding="utf-8")):
            wrong.append(f"{path.relative_to(root)}: {link}, there is no such heading")
    return wrong


def main() -> int:
    names = subprocess.run(["git", "ls-files", "-z", "*.md"], cwd=ROOT, check=True, capture_output=True, text=True).stdout.split("\0")
    wrong = [line for name in names if name and not name.startswith(LEFT_OUT) and (ROOT / name).exists() for line in broken(ROOT / name)]
    print("\n".join(wrong) or "Every link leads somewhere.")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
