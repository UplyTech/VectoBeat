"""The command /guildinfo."""

from __future__ import annotations

import discord
from discord import app_commands

from src.commands.info.common import AGE_LABELS, FEATURE_LABELS, MSG_GUILD_ONLY, VERIFICATION_LABELS
from src.utils.cards import card, plain
from src.utils.card_view import CardView
from src.utils.command_topics import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class Server(CommandPart):
    """The command /guildinfo."""

    @app_commands.command(name="guildinfo", description="Show details about this server.",
                          extras=about(needs="manage_guild"))
    @app_commands.checks.has_permissions(manage_guild=True)
    async def guildinfo(self, inter: discord.Interaction) -> None:
        """Show information about the guild the command is run in."""
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return

        guild = inter.guild
        lang = language_for(inter, public=True)
        factory = EmbedFactory(guild.id, lang)
        embed = factory.primary(guild.name)
        embed.description = t("Created {time}", lang, time=self._format_datetime(guild.created_at))

        owner = guild.owner or (await self.bot.fetch_user(guild.owner_id) if guild.owner_id else None)
        owner_value = getattr(owner, "name", t("Unknown", lang)) + f" (`||{getattr(owner, 'id', '–')}||`)"
        embed.add_field(name=t("Owner", lang), value=owner_value, inline=True)

        total_members = guild.member_count or len(guild.members) or 0
        embed.add_field(name=t("Members", lang), value=f"`{total_members}`", inline=True)

        bot_count = sum(1 for member in guild.members if getattr(member, "bot", False)) if guild.members else 0
        human_count = max(total_members - bot_count, 0)
        embed.add_field(name=t("People / bots", lang), value=f"`{human_count}` / `{bot_count}`", inline=True)

        embed.add_field(
            name=t("Channels", lang),
            value="\n".join(
                [
                    t("Text channels: {number}", lang, number=len(guild.text_channels)),
                    t("Voice channels: {number}", lang, number=len(guild.voice_channels)),
                    t("Stage channels: {number}", lang, number=len(guild.stage_channels)),
                ]
            ),
            inline=True,
        )
        sorted_roles = sorted(guild.roles, key=lambda role: role.position, reverse=True)
        top_roles = [role.mention for role in sorted_roles if role != guild.default_role][:5]
        top_roles_display = ", ".join(top_roles) if top_roles else "–"
        embed.add_field(
            name=t("Roles", lang),
            value=t("{number} in total, at the top: {roles}", lang, number=len(guild.roles), roles=top_roles_display),
            inline=True,
        )

        boosts = guild.premium_subscription_count or 0
        boost_tier = getattr(guild, "premium_tier", None)
        embed.add_field(
            name=t("Boosts", lang),
            value=t("{number} • level {level}", lang, number=boosts, level=boost_tier),
            inline=True,
        )

        verification = getattr(guild, "verification_level", None)
        nsfw_level = getattr(guild, "nsfw_level", None)
        locale = getattr(guild, "preferred_locale", "–")
        embed.add_field(
            name=t("Safety", lang),
            value="\n".join(
                [
                    t("Verification: {level}", lang, level=self._label(VERIFICATION_LABELS, verification, lang)),
                    t("Age rating: {level}", lang, level=self._label(AGE_LABELS, nsfw_level, lang)),
                    t("Language: {locale}", lang, locale=locale),
                ]
            ),
            inline=True,
        )

        afk_channel = guild.afk_channel.mention if guild.afk_channel else "–"
        afk_timeout = f"{guild.afk_timeout} s" if guild.afk_timeout else "–"
        system_channel = guild.system_channel.mention if guild.system_channel else "–"
        widget_status = t("✅ On", lang) if guild.widget_enabled else t("❌ Off", lang)
        embed.add_field(
            name=t("Special channels", lang),
            value="\n".join(
                [
                    t("Inactive people: {channel} (after {time})", lang, channel=afk_channel, time=afk_timeout),
                    t("Messages from Discord: {channel}", lang, channel=system_channel),
                    f"Widget: {widget_status}",
                ]
            ),
            inline=True,
        )

        emojis_count = len(guild.emojis)
        stickers_count = len(guild.stickers)
        embed.add_field(
            name=t("Emojis and stickers", lang),
            value=f"{emojis_count} / {stickers_count}",
            inline=True,
        )

        known = [t(FEATURE_LABELS[feature], lang) for feature in sorted(guild.features) if feature in FEATURE_LABELS]
        features = ", ".join(known) or "–"
        embed.add_field(name=t("Extras of this server", lang), value=features, inline=False)

        if guild.icon:
            embed.set_thumbnail(url=guild.icon.url)

        view = CardView()
        if guild.icon:
            view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=guild.icon.url, label=t("Icon", lang)))
        if guild.banner:
            view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=guild.banner.url, label=t("Banner", lang)))
        if guild.splash:
            view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=guild.splash.url, label=t("Invite background", lang)))
        if guild.vanity_url_code:
            vanity_url = f"https://discord.gg/{guild.vanity_url_code}"
            view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=vanity_url, label=t("Own invite link", lang)))

        await inter.response.send_message(view=card(embed, view))
