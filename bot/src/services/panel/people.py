"""Who listens, and which channels and roles a server has."""

from __future__ import annotations

import asyncio
import time
from typing import Any, Dict, Iterable, List

import discord

from src.services import seats
from src.services.panel.common import KNOWN_FOR, PEOPLE_PER_SERVER, PEOPLE_SECONDS, UNKNOWN_FOR
from src.services.panel_errors import PanelError as PanelError
from src.utils.part import Part


class People(Part):
    """Who listens, and which channels and roles a server has."""

    async def _look_up(self, guild: discord.Guild, user_ids: Iterable[int]) -> Dict[int, Dict[str, Any]]:
        """Name and picture of accounts. Discord is asked once an hour for each of them."""
        now = time.monotonic()
        known = self._people.setdefault(guild.id, {})
        wanted = set(user_ids)
        missing = [user_id for user_id in wanted if user_id not in known or known[user_id]["until"] < now][:100]
        if missing:
            if len(known) > PEOPLE_PER_SERVER:
                known.clear()
            found: Dict[int, Any] = {}
            try:
                query = guild.query_members(user_ids=missing, limit=100, cache=False)
                found = {member.id: member for member in await asyncio.wait_for(query, PEOPLE_SECONDS)}
            except Exception as exc:
                self.logger.debug("Could not look up people in guild %s: %r", guild.id, exc)
            for user_id in missing:
                member = found.get(user_id)
                known[user_id] = {
                    "name": member.display_name if member else None,
                    "avatar": str(member.display_avatar.url) if member else None,
                    "bot": bool(member and member.bot),
                    "until": now + (KNOWN_FOR if member else UNKNOWN_FOR),
                }
        return {user_id: known[user_id] for user_id in wanted if user_id in known}

    @staticmethod
    def _user_id(value: Any) -> int:
        return int(value) if str(value or "").isdigit() else 0

    def _listeners(self, channel: Any) -> int:
        """Count the people in a voice channel.

        The bot keeps no members in memory, so ``members`` is usually empty. The voice states
        are always there, but only this bot can be told apart from people in them.
        """
        if channel.members:
            return sum(1 for member in channel.members if not member.bot)
        return len(set(getattr(channel, "voice_states", {})) - seats.own_ids(self.bot))

    def _channels(self, guild: discord.Guild) -> List[Dict[str, Any]]:
        return [
            {"id": str(channel.id), "name": channel.name, "listeners": self._listeners(channel)}
            for channel in guild.voice_channels
        ]

    @staticmethod
    def _roles(guild: discord.Guild) -> List[discord.Role]:
        """Roles that can become a DJ role, highest first."""
        return [role for role in reversed(guild.roles) if not role.is_default() and not role.managed]

    # ------------------------------------------------------------------ playlists
    @staticmethod
    def _name(data: Dict[str, Any]) -> str:
        name = str(data.get("name") or "").strip()[:50]
        if not name or ":" in name:
            raise PanelError("invalid_name", 400)
        return name

    # ------------------------------------------------------------------ messages in a text channel
    @staticmethod
    def _may_write(guild: discord.Guild, channel: Any) -> bool:
        rights = channel.permissions_for(guild.me)
        return bool(rights.view_channel and rights.send_messages and rights.embed_links)

    def text_channels(self, guild: discord.Guild) -> List[Dict[str, str]]:
        """Return the text channels the bot may write in."""
        return [{"id": str(channel.id), "name": channel.name} for channel in guild.text_channels if self._may_write(guild, channel)]

    def check_text_channel(self, guild: discord.Guild, channel_id: Any) -> Any:
        channel = next((entry for entry in guild.text_channels if str(entry.id) == str(channel_id)), None)
        if channel is None:
            raise PanelError("text_channel_missing")
        if not self._may_write(guild, channel):
            raise PanelError("may_not_write")
        return channel
