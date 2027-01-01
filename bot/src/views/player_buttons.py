"""The buttons below the player message."""

from __future__ import annotations

from typing import Any, Optional, Tuple

from src.utils.cards import plain
from src.utils.i18n import language_for, mark, t
from src.utils.replies import short_answer
from src.utils.tone import say

VOLUME_STEP = 10
# ID, emoji, label, row
BUTTONS: Tuple[Tuple[str, str, Optional[str], int], ...] = (
    ("pause", "⏯️", None, 0), ("skip", "⏭️", None, 0), ("stop", "⏹️", None, 0), ("quieter", "🔉", None, 0), ("louder", "🔊", None, 0),
    ("queue", "📜", mark("Queue"), 1), ("lyrics", "🎤", mark("Lyrics"), 1), ("heart", "❤️", None, 1),
)

async def press(bot: Any, inter: Any, action: str) -> None:
    """Run the command behind a button."""
    if inter.guild is None:
        return
    player = bot.lavalink.player_manager.get(inter.guild.id)
    controls = bot.get_cog("MusicControls")
    if action == "pause":
        command = controls.resume if player and player.paused else controls.pause
        await command.callback(controls, inter)
    elif action in ("skip", "stop"):
        await getattr(controls, action).callback(controls, inter)
    elif action in ("quieter", "louder"):
        step = VOLUME_STEP if action == "louder" else -VOLUME_STEP
        level = max(0, min(200, int(player.volume if player else 100) + step))
        await controls.volume.callback(controls, inter, level)
    elif action == "queue":
        cog = bot.get_cog("QueueCommands")
        await cog.queue.callback(cog, inter)
    elif action == "lyrics":
        await bot.get_cog("PrefixEvents").lyrics(inter, private=True)
    elif action == "heart":
        await _heart(bot, inter, player)
    bot.session.changed(inter.guild.id)


async def _heart(bot: Any, inter: Any, player: Any) -> None:
    """Save the current song for this person, or take it out again. Only the person sees the answer."""
    if player is None or player.current is None or player.fetch("quiz"):
        await short_answer(inter, "Nothing is playing right now.")
        return
    lang = language_for(inter)
    result = await bot.favorites.toggle(inter.user.id, player.current)
    if result == "added":
        text = say(bot, inter.guild.id, "Saved to your favorites.", lang)
    elif result == "removed":
        text = t("Removed from your favorites.", lang)
    else:
        text = t("Your favorites are full. `/favorites remove` makes room.", lang)
    await inter.response.send_message(view=plain(text), ephemeral=True)
