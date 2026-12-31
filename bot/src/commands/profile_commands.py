"""Slash commands for managing per-guild playback profiles."""

from __future__ import annotations

from typing import Optional, TYPE_CHECKING, Any

import aiohttp
import discord
from discord import app_commands
from discord.ext import commands

from src.services.profile_service import GuildProfileManager
from src.utils.cards import card, plain
from src.utils.command_info import SET_UP, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t

if TYPE_CHECKING:
    from src.services.profile_service import GuildProfile

MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_MEMBER_UNKNOWN = mark("I couldn't find you on this server. Please try again.")

ANNOUNCEMENT_LABELS = {"rich": mark("Card with cover"), "minimal": mark("One line of text")}


def _manager(bot: Any) -> GuildProfileManager:
    manager = getattr(bot, "profile_manager", None)
    if not manager:
        raise RuntimeError("GuildProfileManager not initialised on bot.")
    return manager


class ProfileCommands(commands.Cog):
    """Expose guild-level configuration toggles for playback behaviour."""

    help_area = mark("Music on this server")
    help_place = 90

    def __init__(self, bot: commands.Bot):
        from typing import cast, Any
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)

    profile = app_commands.Group(
        name="profile",
        description="Choose how music plays on this server.",
        guild_only=True,
    )

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _ensure_manage_guild(inter: discord.Interaction) -> Optional[str]:
        """Verify the invoker has manage_guild permissions."""
        lang = language_for(inter)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if not member.guild_permissions.manage_guild:
            return t("You need the `Manage Server` permission for this.", lang)
        return None

    async def _push_bot_defaults(self, user_id: int, defaults: dict[str, int | bool | str]) -> None:
        """Synchronise bot defaults back to the control panel."""
        settings_service = getattr(self.bot, "server_settings", None)
        if not settings_service or not getattr(settings_service, "config", None):
            return
        base_url = getattr(settings_service.config, "base_url", None)
        api_key = getattr(settings_service.config, "api_key", None)
        if not base_url or not api_key:
            return
        url = f"{base_url.rstrip('/')}/api/account/bot-settings"
        headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
        payload = {"discordId": str(user_id), **defaults}
        try:
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=5)) as session:
                async with session.put(url, json=payload, headers=headers) as resp:
                    if resp.status >= 400:
                        bot_logger = getattr(self.bot, "logger", None)
                        if bot_logger:
                            body = (await resp.text())[:200]
                            bot_logger.warning("Bot defaults sync failed (%s): %s", resp.status, body)
        except Exception as exc:  # pragma: no cover - defensive best-effort
            bot_logger = getattr(self.bot, "logger", None)
            if bot_logger:
                bot_logger.debug("Bot defaults sync error: %s", exc)

    @staticmethod
    def _profile_embed(inter: discord.Interaction, profile: GuildProfile) -> discord.Embed:
        """Build a concise embed representing the guild profile."""
        lang = language_for(inter)

        def switch(enabled: bool) -> str:
            return t("✅ On", lang) if enabled else t("❌ Off", lang)

        style = t(ANNOUNCEMENT_LABELS[profile.announcement_style], lang)
        embed = EmbedFactory(inter.guild.id if inter.guild else None, lang).primary(t("Music on this server", lang))
        embed.add_field(name=t("Volume at the start", lang), value=f"`{profile.default_volume}%`", inline=True)
        embed.add_field(name=t("Autoplay", lang), value=switch(profile.autoplay), inline=True)
        embed.add_field(name=t("Song messages", lang), value=style, inline=True)
        embed.add_field(name=t("Clearer sound", lang), value=switch(profile.adaptive_mastering), inline=True)
        embed.add_field(name=t("Activity log", lang), value=switch(profile.compliance_mode), inline=True)
        embed.set_footer(text=t("You can change all of this with the /profile commands.", lang))
        return embed

    # ------------------------------------------------------------------ slash commands
    @profile.command(name="show", description="Show how music plays on this server.")
    async def show(self, inter: discord.Interaction) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        profile = _manager(self.bot).get(inter.guild.id)  # type: ignore[union-attr]
        await inter.response.send_message(view=card(self._profile_embed(inter, profile)), ephemeral=True)

    @profile.command(name="set-volume", description="Set the volume I start with on this server.",
                     extras=about(topic=SET_UP, place=4, example="60"))
    @app_commands.describe(level="Volume in percent, 100 is normal")
    async def set_volume(self, inter: discord.Interaction, level: app_commands.Range[int, 0, 200]) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, volume=level)  # type: ignore[union-attr]

        player = self.bot.lavalink.player_manager.get(inter.guild.id)  # type: ignore[union-attr]
        if player:
            await player.set_volume(profile.default_volume)

        await inter.response.send_message(
            view=card(self._profile_embed(inter, profile)),
            ephemeral=True,
        )
        # Push the new default back to the control panel so UI stays in sync. This can take longer
        # than Discord waits for an answer.
        await self._push_bot_defaults(inter.user.id, {"defaultVolume": profile.default_volume})

    @profile.command(name="set-autoplay", description="Let me add matching songs when the queue is empty.")
    @app_commands.describe(enabled="Switch it on or off")
    async def set_autoplay(self, inter: discord.Interaction, enabled: bool) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        if enabled:
            service = getattr(self.bot, "server_settings", None)
            if service and not await service.allows_ai_recommendations(inter.guild.id):
                lang = language_for(inter)
                warning = EmbedFactory(inter.guild.id, lang).warning(
                    t("Autoplay is part of the Pro plan", lang),
                    t("You can change the plan of this server in the Control Panel.", lang),
                )
                await inter.response.send_message(view=card(warning), ephemeral=True)
                return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, autoplay=enabled)  # type: ignore[union-attr]

        player = self.bot.lavalink.player_manager.get(inter.guild.id)  # type: ignore[union-attr]
        if player:
            player.store("autoplay_enabled", profile.autoplay)

        await inter.response.send_message(
            view=card(self._profile_embed(inter, profile)),
            ephemeral=True,
        )

    @profile.command(name="set-announcement", description="Choose what the message for a new song looks like.")
    @app_commands.describe(style="A card with the cover or one line of text")
    @app_commands.choices(
        style=[
            app_commands.Choice(name="Card with cover", value="rich"),
            app_commands.Choice(name="One line of text", value="minimal"),
        ]
    )
    async def set_announcement(self, inter: discord.Interaction, style: app_commands.Choice[str]) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, announcement_style=style.value)  # type: ignore[union-attr]

        player = self.bot.lavalink.player_manager.get(inter.guild.id)  # type: ignore[union-attr]
        if player:
            player.store("announcement_style", profile.announcement_style)

        await inter.response.send_message(
            view=card(self._profile_embed(inter, profile)),
            ephemeral=True,
        )

    @profile.command(name="set-mastering", description="A little more bass and treble for every song.")
    @app_commands.describe(enabled="Switch it on or off")
    async def set_mastering(self, inter: discord.Interaction, enabled: bool) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, adaptive_mastering=enabled)

        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        if player:
            cog = self.bot.get_cog("MusicEvents")
            if cog and hasattr(cog, "_apply_adaptive_mastering"):
                from typing import cast, Any
                await cast(Any, cog)._apply_adaptive_mastering(player)

        await inter.response.send_message(view=card(self._profile_embed(inter, profile)), ephemeral=True)

    @profile.command(name="set-compliance", description="Keep an activity log that you can export.")
    @app_commands.describe(enabled="Switch it on or off")
    async def set_compliance(self, inter: discord.Interaction, enabled: bool) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, compliance_mode=enabled)
        await inter.response.send_message(view=card(self._profile_embed(inter, profile)), ephemeral=True)


async def setup(bot: commands.Bot):
    await bot.add_cog(ProfileCommands(bot))
