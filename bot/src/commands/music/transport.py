"""Stop, pause, continue, repeat and jumping within a song."""

from __future__ import annotations

import discord
from discord import app_commands

from src.utils.cards import card
from src.utils.command_topics import PLAYING, about
from src.utils.i18n import t
from src.utils.part import CommandPart
from src.utils.replies import short_answer


class Transport(CommandPart):
    """Stop, pause, continue, repeat and jumping within a song."""

    @app_commands.command(name="stop", description="Stop the music and empty the queue.",
                          extras=about(place=8, words="end finish beenden aufhören stoppen"))
    async def stop(self, inter: discord.Interaction) -> None:
        """Stop playback completely and clear the queue."""
        factory, player = await self._prepare_dj_command(inter, check_playing=False)
        if not factory or not player:
            return
        if quiz := player.fetch("quiz"):
            quiz.end(restore=False)
        player.queue.clear()
        await player.stop()
        if session := self._session():
            session.stopped(player)
        embed = factory.success(self._say(inter, "Stopped", factory.lang), t("The music is off and the queue is empty.", factory.lang))
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "stop")
        await self._publish_queue_state(player, "stop")
        await self._apply_automation_rules(inter.guild.id, player, "stop")
        await self._record_compliance(inter.guild.id, "stop", {"remaining": len(player.queue)})
        await self._record_analytics(
            inter.guild.id,
            "stop",
            {"cleared": True},
        )

    @app_commands.command(name="pause", description="Pause the music.",
                          extras=about(topic=PLAYING, place=4, words="break anhalten pausieren"))
    async def pause(self, inter: discord.Interaction) -> None:
        """Pause the player."""
        factory, player = await self._prepare_dj_command(inter, check_playing=True)
        if not factory or not player:
            return
        if player.paused:
            await short_answer(inter, "The music is already paused.")
            return
        await player.set_pause(True)
        embed = factory.primary(self._say(inter, "Paused", factory.lang))
        embed.add_field(name=t("Song", factory.lang), value=f"**{player.current.title}**", inline=False)  # type: ignore
        await inter.response.send_message(view=card(embed), ephemeral=True)
        if player.current:
            await self._log_dj_action(inter, "pause", details=player.current.title)

    @app_commands.command(name="resume", description="Continue the paused music.",
                          extras=about(place=7, words="continue fortsetzen weiterspielen"))
    async def resume(self, inter: discord.Interaction) -> None:
        """Resume the player if it is paused."""
        waiting = self.bot.lavalink.player_manager.get(inter.guild.id) if inter.guild else None
        # The queue may have been kept while no song could be played, see trouble_service.py.
        stuck = bool(waiting and waiting.queue and not waiting.is_playing and not waiting.fetch("quiz"))
        factory, player = await self._prepare_dj_command(inter, check_playing=not stuck)
        if not factory or not player:
            return
        if stuck:
            title = player.queue[0].title
            await player.play()
            embed = factory.primary(self._say(inter, "Playing again", factory.lang), f"**{title}**")
            await inter.response.send_message(view=card(embed), ephemeral=True)
            await self._log_dj_action(inter, "resume", details=title)
            return
        if not player.paused:
            await short_answer(inter, "The music is not paused.")
            return
        await player.set_pause(False)
        embed = factory.primary(self._say(inter, "Playing again", factory.lang))
        embed.add_field(name=t("Song", factory.lang), value=f"**{player.current.title}**", inline=False)  # type: ignore
        await inter.response.send_message(view=card(embed), ephemeral=True)
        if player.current:
            await self._log_dj_action(inter, "resume", details=player.current.title)

    @app_commands.command(name="loop", description="Repeat the current song or the whole queue.",
                          extras=about(topic=PLAYING, place=6, words="repeat again wiederholen wiederholung dauerschleife schleife", example="Queue"))
    @app_commands.describe(mode="What to repeat")
    @app_commands.choices(
        mode=[
            app_commands.Choice(name="Off", value=0),
            app_commands.Choice(name="Song", value=1),
            app_commands.Choice(name="Queue", value=2),
        ]
    )
    async def loop(self, inter: discord.Interaction, mode: app_commands.Choice[int]) -> None:
        """Set the loop mode for the player."""
        factory, player = await self._prepare_dj_command(inter, check_playing=False)
        if not factory or not player:
            return
        player.loop = mode.value  # type: ignore
        embed = factory.primary(t("Repeat: {mode}", factory.lang, mode=t(mode.name, factory.lang)))
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "loop", details=mode.name)

    @app_commands.command(name="timeshift", description="Jump to a point in the current song.",
                          extras=about(place=9, words="seek jump spulen vorspulen springen", example="1:30"))
    @app_commands.describe(position="Minutes and seconds, for example 1:30")
    async def timeshift(self, inter: discord.Interaction, position: str):
        """Move to a timestamp within the current track without restarting playback."""
        factory, player = await self._prepare_dj_command(inter, check_playing=True)
        if not factory or not player:
            return

        try:
            mins, secs = map(int, position.split(":"))
            if mins < 0 or secs < 0:
                raise ValueError(position)
            target = (mins * 60 + secs) * 1000
        except ValueError:
            await inter.response.send_message(
                view=card(factory.error(t("Please write the time like this: `1:30`.", factory.lang))),
                ephemeral=True,
            )
            return

        if target >= player.current.duration:  # type: ignore[union-attr]
            await inter.response.send_message(
                view=card(factory.warning(t("The song is not that long.", factory.lang))),
                ephemeral=True,
            )
            return

        await player.seek(target)
        embed = factory.primary(t("Jumped to {position}", factory.lang, position=position))
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "timeshift", details=position)

    @app_commands.command(name="replay", description="Play the current song from the beginning.")
    async def replay(self, inter: discord.Interaction) -> None:
        """Restart the current track from the beginning."""
        factory, player = await self._prepare_dj_command(inter, check_playing=True)
        if not factory or not player:
            return
        await player.seek(0)
        embed = factory.primary(t("From the beginning", factory.lang), f"**{player.current.title}**")  # type: ignore
        await inter.response.send_message(view=card(embed), ephemeral=True)
        if player.current:
            await self._log_dj_action(inter, "replay", details=player.current.title)
