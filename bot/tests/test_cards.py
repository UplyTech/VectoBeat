"""Every message of the bot is made of Components V2: text, pictures and buttons in one, never an embed."""

import ast

from src.utils import language_files

SENDING = {"send", "send_message", "reply", "create_thread", "edit", "edit_message", "edit_original_response"}

# ------------------------------------------------------------------ nothing else is sent
def test_no_message_is_sent_as_an_embed_or_as_content():
    """What this finds would arrive as a classic message, or fail, because Discord does not mix the two."""
    found = []
    for path in sorted(language_files.SOURCE_DIR.rglob("*.py")):
        for node in ast.walk(ast.parse(path.read_text("utf-8"))):
            if not isinstance(node, ast.Call):
                continue
            name = getattr(node.func, "attr", "")
            given = {keyword.arg: keyword.value for keyword in node.keywords}
            classic = [part for part in ("embed", "embeds", "content") if part in given and not (
                isinstance(given[part], ast.Constant) and given[part].value is None or isinstance(given[part], ast.List) and not given[part].elts)]
            by_place = name in ("send", "send_message", "reply") and node.args and path.name != "message_interaction.py"
            emptied = name in SENDING and isinstance(given.get("view"), ast.Constant)
            if classic or by_place or emptied:
                found.append(f"{path.name}:{node.lineno} {ast.unparse(node)[:80]}")
    assert found == []


def test_every_view_can_carry_text():
    found = []
    for path in sorted(language_files.SOURCE_DIR.rglob("*.py")):
        for node in ast.walk(ast.parse(path.read_text("utf-8"))):
            if isinstance(node, ast.ClassDef) and any(ast.unparse(base) == "discord.ui.View" for base in node.bases) and node.name != "CardView":
                found.append(f"{path.name} {node.name}")
    assert found == []
