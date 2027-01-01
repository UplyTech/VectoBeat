#!/usr/bin/env python3
"""Generate markdown documentation for slash commands and commands with a prefix."""

from __future__ import annotations

import ast
from typing import Dict, List

from command_source import BOT_ROOT, REPO_ROOT, extract_commands, extract_groups, plain_value

COMMANDS_DIR = BOT_ROOT / "src" / "commands"
PREFIX_TABLES = BOT_ROOT / "src" / "utils" / "prefix_names.py"
OUTPUT = REPO_ROOT / "docs" / "command_reference.md"

def prefix_lines(slash: Dict[str, str]) -> List[str]:
  """Return the table of the commands that also work as a chat message."""
  tables = {
    node.target.id: plain_value(node.value)
    for node in ast.parse(PREFIX_TABLES.read_text("utf-8")).body
    if isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name)
  }
  lines = ["", "## As a chat message", "", "With the default prefix `!`, see `docs/bot.md`.", ""]
  lines += ["| Command | Also | Description | Slash command |", "| --- | --- | --- | --- |"]
  for name, others in tables["PREFIX_COMMANDS"].items():
    same = tables["SLASH_NAMES"].get(name, name)
    own = tables["OWN_COMMANDS"].get(name)
    also = ", ".join(f"`!{other}`" for other in others) or "–"
    lines.append(f"| `!{name}` | {also} | {own or slash[same]} | {'–' if own else f'`/{same}`'} |")
  return lines


def generate() -> None:
  entries: List[Dict[str, str]] = []
  trees = {path: ast.parse(path.read_text("utf-8")) for path in sorted(COMMANDS_DIR.rglob("*.py"))}
  # A group and its commands may stand in different files.
  groups = {name: group for tree in trees.values() for name, group in extract_groups(tree).items()}
  for path, tree in trees.items():
    entries.extend(extract_commands(path, tree, groups))

  entries.sort(key=lambda item: item["command"].lower())
  lines = ["# Slash Command Reference", "", "| Command | Description | Source |", "| --- | --- | --- |"]
  for entry in entries:
    source = f"{entry['module']}::{entry['class']}.{entry['function']}"
    desc = entry["description"].replace("|", "\\|")
    lines.append(f"| `/{entry['command']}` | {desc or '_No description_'} | `{source}` |")

  lines += prefix_lines({entry["command"]: entry["description"] for entry in entries})

  OUTPUT.write_text("\n".join(lines) + "\n", "utf-8")
  print(f"Wrote {len(entries)} commands to {OUTPUT}")

if __name__ == "__main__":
  generate()
