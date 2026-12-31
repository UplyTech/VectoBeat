"""Names of Discord permissions, worded like in Discord itself."""

from __future__ import annotations

from typing import Any, Dict, Iterable

from src.utils.i18n import mark, t

PERMISSION_LABELS: Dict[str, str] = {
    "view_channel": mark("View Channel"),
    "send_messages": mark("Send Messages"),
    "send_messages_in_threads": mark("Send Messages in Threads"),
    "embed_links": mark("Embed Links"),
    "attach_files": mark("Attach Files"),
    "add_reactions": mark("Add Reactions"),
    "use_external_emojis": mark("Use External Emojis"),
    "read_message_history": mark("Read Message History"),
    "use_slash_commands": mark("Use Application Commands"),
    "connect": mark("Connect"),
    "speak": mark("Speak"),
    "use_voice_activation": mark("Use Voice Activity"),
    "stream": mark("Video"),
    "priority_speaker": mark("Priority Speaker"),
    "manage_messages": mark("Manage Messages"),
    "move_members": mark("Move Members"),
    "mute_members": mark("Mute Members"),
    "deafen_members": mark("Deafen Members"),
    "administrator": mark("Administrator"),
    "manage_guild": mark("Manage Server"),
    "manage_roles": mark("Manage Roles"),
    "manage_channels": mark("Manage Channels"),
    "set_voice_channel_status": mark("Set Voice Channel Status"),
}

# What a command asks of the person who uses it, not of the bot.
MEMBER_PERMISSION_LABELS: Dict[str, str] = {"manage_guild": mark("Manage Server")}


def permission_label(name: str, lang: str) -> str:
    """Return the name of a permission as Discord shows it."""
    label = {**PERMISSION_LABELS, **MEMBER_PERMISSION_LABELS}.get(name)
    return t(label, lang) if label else name.replace("_", " ").title()


def permission_lines(granted: Any, names: Iterable[str], lang: str) -> str:
    """List permissions, one per line, each with a tick or a cross."""
    return "\n".join(f"{'✅' if getattr(granted, name, False) else '❌'} {permission_label(name, lang)}" for name in names)


def manages_server(user: Any) -> bool:
    """Return whether this person may change the settings of the server."""
    rights = getattr(user, "guild_permissions", None)
    return bool(rights and (rights.manage_guild or rights.administrator))
