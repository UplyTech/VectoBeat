"""Values that several files of this folder share."""

from __future__ import annotations

from typing import Any

from src.services.profile_service import GuildProfileManager
from src.utils.i18n import mark

MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_MEMBER_UNKNOWN = mark("I couldn't find you on this server. Please try again.")
ANNOUNCEMENT_LABELS = {"rich": mark("Card with cover"), "minimal": mark("One line of text")}

def _manager(bot: Any) -> GuildProfileManager:
    manager = getattr(bot, "profile_manager", None)
    if not manager:
        raise RuntimeError("GuildProfileManager not initialised on bot.")
    return manager
