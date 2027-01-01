"""The command /permissions."""

from __future__ import annotations

import discord
from discord import app_commands

from src.utils.cards import card, plain
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart
from src.utils.permissions import permission_label, permission_lines


class Permissions(CommandPart):
    """The command /permissions."""

    @app_commands.command(name="permissions", description="Show what I may do in this channel and what is missing.")
    async def permissions(self, inter: discord.Interaction) -> None:
        """Display the bot's effective permissions for the current channel."""
        lang = language_for(inter)
        if not inter.guild or not isinstance(inter.channel, discord.abc.GuildChannel):
            await inter.response.send_message(view=plain(t("This command only works in a channel on a server.", lang)), ephemeral=True)
            return

        guild = inter.guild
        me = guild.me or guild.get_member(self.bot.user.id)  # type: ignore
        if not me:
            await inter.response.send_message(
                view=plain(t("I couldn't check my permissions on this server. Please try again.", lang)), ephemeral=True
            )
            return

        perms = inter.channel.permissions_for(me)
        factory = EmbedFactory(guild.id, lang)
        embed = factory.primary(t("My permissions in {channel}", lang, channel=inter.channel.name))

        recommended = (
            "view_channel",
            "send_messages",
            "embed_links",
            "attach_files",
            "read_message_history",
            "send_messages_in_threads",
        )
        voice = ("connect", "speak", "use_voice_activation")
        missing = [permission_label(name, lang) for name in recommended if not getattr(perms, name, False)]

        embed.add_field(name=t("Channel", lang), value=permission_lines(perms, recommended, lang), inline=False)
        embed.add_field(name=t("Voice", lang), value=permission_lines(perms, voice, lang), inline=True)

        if missing:
            embed.add_field(name=t("Missing", lang), value=", ".join(missing), inline=False)
        embed.add_field(name=t("Permission number", lang), value=f"`{me.guild_permissions.value}`", inline=True)

        bot_id = self.bot.user.id if self.bot.user else 0
        invite_url = (
            f"https://discord.com/api/oauth2/authorize?client_id={bot_id}"
            "&permissions=274914724864&scope=bot%20applications.commands%20identify"
        )
        view = CardView()
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=invite_url, label=t("Invite again with all permissions", lang)))
        view.add_item(
            discord.ui.Button(
                style=discord.ButtonStyle.link,
                url="https://support.discord.com/hc/en-us/articles/206029707-Setting-Up-Permissions-FAQ",
                label=t("Help with permissions", lang),
            )
        )

        await inter.response.send_message(view=card(embed, view), ephemeral=True)
