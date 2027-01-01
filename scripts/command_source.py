"""Reads the slash commands from the source files of the bot."""

from __future__ import annotations

import ast
from pathlib import Path
from typing import Any, Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parents[1]
BOT_ROOT = REPO_ROOT / "bot"

def attr_name(node: ast.AST) -> str:
  if isinstance(node, ast.Attribute):
    return f"{attr_name(node.value)}.{node.attr}"
  if isinstance(node, ast.Name):
    return node.id
  return ""


def const_value(node: Optional[ast.AST]) -> Optional[str]:
  if isinstance(node, ast.Constant) and isinstance(node.value, str):
    return node.value
  return None


def kw_value(call: ast.Call, key: str) -> Optional[str]:
  for kw in call.keywords:
    if kw.arg == key:
      return const_value(kw.value)
  return None


def extract_groups(module: ast.Module) -> Dict[str, Dict[str, str]]:
  groups: Dict[str, Dict[str, str]] = {}

  class Collector(ast.NodeVisitor):
    def visit_Assign(self, node: ast.Assign):
      if isinstance(node.value, ast.Call):
        func_name = attr_name(node.value.func)
        if func_name.endswith("app_commands.Group"):
          for target in node.targets:
            if isinstance(target, ast.Name):
              groups[target.id] = {
                "name": kw_value(node.value, "name") or target.id,
                "description": kw_value(node.value, "description") or "",
              }
      self.generic_visit(node)

  Collector().visit(module)
  return groups


def extract_commands(path: Path, tree: ast.Module, groups: Dict[str, Dict[str, str]]) -> List[Dict[str, str]]:
  results: List[Dict[str, str]] = []

  for node in tree.body:
    if isinstance(node, ast.ClassDef):
      class_name = node.name
      for item in node.body:
        if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
          info = command_info(item, groups)
          if info:
            info["module"] = str(path.relative_to(BOT_ROOT))
            info["class"] = class_name
            results.append(info)
  return results

FuncType = ast.FunctionDef | ast.AsyncFunctionDef

def command_info(func: FuncType, groups: Dict[str, Dict[str, str]]) -> Optional[Dict[str, str]]:
  for deco in func.decorator_list:
    if isinstance(deco, ast.Call):
      target = attr_name(deco.func)
      if target.endswith("app_commands.command"):
        return build_command_record(func, deco, None)
      if target.endswith(".command"):
        group_var = target.rsplit(".", 1)[0]
        key = group_var.split(".")[-1]
        group = groups.get(key) or {"name": key, "description": ""}
        return build_command_record(func, deco, group)
  return None


def build_command_record(
  func: FuncType,
  decorator: ast.Call,
  group: Optional[Dict[str, str]],
) -> Dict[str, str]:
  name = kw_value(decorator, "name") or func.name
  description = kw_value(decorator, "description") or (ast.get_docstring(func) or "")
  description = description.strip().splitlines()[0] if description else ""
  if group:
    full_name = f"{group['name']} {name}"
  else:
    full_name = name
  return {
    "command": full_name,
    "description": description,
    "function": func.name,
  }


def plain_value(node: Optional[ast.AST]) -> Any:
  """Return a dict, tuple or text from the source. ``mark("text")`` counts as its text."""
  if isinstance(node, ast.Dict):
    return {plain_value(key): plain_value(value) for key, value in zip(node.keys, node.values)}
  if isinstance(node, ast.Tuple):
    return tuple(plain_value(entry) for entry in node.elts)
  if isinstance(node, ast.Call):
    return plain_value(node.args[0])
  return const_value(node)
