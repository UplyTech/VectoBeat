"""/musicchannel: one text channel where people only write the name of a song."""

from __future__ import annotations

from typing import Any, Optional

import discord
from discord import app_commands
from discord.ext import commands

from src.utils.cards import card, plain
from src.utils.command_topics import PLAY, SET_UP, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, language_for, mark, t
from src.utils.permissions import manages_server, permission_label

NEEDED = ("view_channel", "send_messages", "embed_links")
MSG_READY = mark("{channel} is the music channel now. Whoever writes the name of a song there hears it in the voice channel.")
MSG_NOT_TIDY = mark("I can't delete messages there. If the channel should stay tidy, I need the permission `{permission}`.")


class MusicChannelCommands(commands.Cog):
    help_area = mark("Music channel")
    help_place = 70

    def __init__(self, bot: Any) -> None:
        self.bot = bot

    musicchannel = app_commands.Group(
        name="musicchannel", description="A channel where people only write the name of a song.", guild_only=True,
        default_permissions=discord.Permissions(manage_guild=True),
    )

    async def _refused(self, inter: Any, *, reads: bool = True) -> bool:
        """Answer and return True if this person may not do it, or if the bot cannot read messages."""
        lang = language_for(inter)
        text: Optional[str] = None
        if inter.guild is None:
            text = t("This command only works on a server.", lang)
        elif not manages_server(inter.user):
            text = t("You need the `Manage Server` permission for this.", lang)
        elif reads and not self.bot.intents.message_content:
            text = t("I can't read messages at the moment, so a music channel would not work. `/play` works everywhere.", lang)
        if text is None:
            return False
        await inter.response.send_message(view=plain(text), ephemeral=True)
        return True

    async def _use(self, inter: Any, channel: Any) -> None:
        """Take the channel if the bot has the rights it needs there, and say what is missing otherwise."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id, lang)
        rights = channel.permissions_for(inter.guild.me)
        missing = [permission_label(name, lang) for name in NEEDED if not getattr(rights, name)]
        if missing:
            text = t("In {channel} I'm missing: {permissions}.", lang, channel=channel.mention, permissions=", ".join(f"`{name}`" for name in missing))
            await inter.followup.send(view=card(factory.error(text)), ephemeral=True)
            return
        messages = self.bot.session.messages
        await messages.leave_channel(inter.guild)
        await self.bot.profile_manager.update(inter.guild.id, music_channel_id=str(channel.id), music_channel_told=not rights.manage_messages)
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        if player and player.current:
            await messages.show(player, channel)
        else:
            await messages.invite(inter.guild, channel)
        lines = [t(MSG_READY, lang, channel=channel.mention)]
        if not rights.manage_messages:
            lines.append(t(MSG_NOT_TIDY, lang, permission=permission_label("manage_messages", lang)))
        await inter.followup.send(view=card(factory.success(t("Saved", lang), "\n".join(lines))), ephemeral=True)

    @musicchannel.command(name="create", description="Let me create a music channel.",
                          extras=about(topic=PLAY, place=5, words="channel requests musikkanal wünsche kanal"))
    async def create(self, inter: discord.Interaction) -> None:
        if await self._refused(inter):
            return
        assert inter.guild is not None
        lang = language_for(inter)
        await inter.response.defer(ephemeral=True)
        existing = self.bot.session.messages.music_channel(inter.guild)
        if existing:
            await inter.followup.send(view=plain(t("This server already has a music channel: {channel}", lang, channel=existing.mention)), ephemeral=True)
            return
        if not inter.guild.me.guild_permissions.manage_channels:
            text = t(
                "I'm missing the permission `{permission}`. You can also create a channel yourself and choose it with `/musicchannel set`.",
                lang, permission=permission_label("manage_channels", lang),
            )
            await inter.followup.send(view=plain(text), ephemeral=True)
            return
        public_lang = guild_language(self.bot, inter.guild)
        try:
            channel = await inter.guild.create_text_channel(
                t("song-requests", public_lang), category=getattr(inter.channel, "category", None),
                topic=t("Write the name of a song here, or paste a link. I'll play it in your voice channel.", public_lang),
            )
        except discord.HTTPException:
            await inter.followup.send(view=plain(t("I couldn't create the channel. Please try again later.", lang)), ephemeral=True)
            return
        await self._use(inter, channel)

    @musicchannel.command(name="set", description="Use one of your channels as the music channel.",
                          extras=about(topic=SET_UP, place=3))
    @app_commands.describe(channel="The text channel for song names")
    async def choose(self, inter: discord.Interaction, channel: discord.TextChannel) -> None:
        if await self._refused(inter):
            return
        await inter.response.defer(ephemeral=True)
        await self._use(inter, channel)

    @musicchannel.command(name="off", description="Stop using the music channel. The channel itself stays.")
    async def off(self, inter: discord.Interaction) -> None:
        if await self._refused(inter, reads=False):
            return
        assert inter.guild is not None
        await inter.response.defer(ephemeral=True)
        await self.bot.session.messages.leave_channel(inter.guild)
        await self.bot.profile_manager.update(inter.guild.id, music_channel_id="", music_channel_told=False)
        text = t("The music channel is off. I no longer read messages there. You can delete the channel if you don't need it.", language_for(inter))
        await inter.followup.send(view=plain(text), ephemeral=True)


async def setup(bot: Any) -> None:
    await bot.add_cog(MusicChannelCommands(bot))
