"""DJ roles and the questions after the invitation."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

import discord

from src.services.panel_errors import PanelError as PanelError
from src.utils.part import Part


class PanelRights(Part):
    """DJ roles and the questions after the invitation."""

    # ------------------------------------------------------------------ DJ roles
    async def _dj(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        manager = self.bot.dj_permissions
        config = manager.config(guild.id)
        log = list(reversed(config.audit))[:30]
        people = await self._look_up(guild, filter(None, (self._user_id(entry.get("user_id")) for entry in log)))
        return {
            "selected": [str(role_id) for role_id in config.roles],
            "roles": [
                {"id": str(role.id), "name": role.name, "colour": str(role.colour), "members": len(role.members)}
                for role in self._roles(guild)
            ],
            "log": [
                {**entry, "user": people.get(self._user_id(entry.get("user_id")), {}).get("name")}
                for entry in log
            ],
        }

    async def _dj_set(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        known = {role.id for role in guild.roles}
        wanted = [int(role_id) for role_id in data.get("roles", []) if str(role_id).isdigit()]
        await self.bot.dj_permissions.set_roles(guild.id, [role_id for role_id in wanted if role_id in known])
        return await self._dj(guild, data)

    # ------------------------------------------------------------------ first setup (/welcome on the website)
    async def _setup(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        profile = self.bot.profile_manager.get(guild.id)
        return {
            "channels": self._channels(guild),
            "homeChannelId": profile.home_channel_id or None,
            "roles": [{"id": str(role.id), "name": role.name, "colour": str(role.colour)} for role in self._roles(guild)],
            "djRoles": [str(role_id) for role_id in self.bot.dj_permissions.config(guild.id).roles],
            "volume": profile.default_volume,
            "autoplay": profile.autoplay,
        }

    async def _setup_save(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store the answers. A missing key is a skipped question and changes nothing."""
        changes: Dict[str, Any] = {}
        if "channelId" in data:
            channel_id = str(data["channelId"] or "")
            if channel_id and not any(str(channel.id) == channel_id for channel in guild.voice_channels):
                raise PanelError("channel_missing")
            changes["home_channel_id"] = channel_id
        if "volume" in data:
            changes["volume"] = int(data["volume"])
        if "autoplay" in data:
            changes["autoplay"] = bool(data["autoplay"])
        roles: Optional[List[int]] = None
        if "djRoles" in data:
            wanted = {str(role_id) for role_id in data["djRoles"]}
            roles = [role.id for role in self._roles(guild) if str(role.id) in wanted]
            if not roles or len(roles) != len(wanted):
                raise PanelError("role_missing")

        # Everything is checked. From here on it is written.
        if roles is not None:
            await self.bot.dj_permissions.set_roles(guild.id, roles)
        if changes:
            await self.bot.profile_manager.update(guild.id, **changes)
        player = self._find(guild)
        if player is not None and "autoplay" in changes:
            player.store("autoplay_enabled", changes["autoplay"])
        wish = data.get("playlist")
        return {"playlist": await self._starter_playlist(guild, wish, data) if isinstance(wish, dict) else None}
