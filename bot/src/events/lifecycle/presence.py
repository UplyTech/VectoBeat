"""The line below the name of the bot."""

import logging
import asyncio

import discord

from src.utils.part import Part

log = logging.getLogger(__name__)


class Presence(Part):
    """The line below the name of the bot."""

    async def _safe_presence_update(self, initial: bool = False) -> None:
        try:
            template = self._status_templates[self._status_index]
            self._status_index = (self._status_index + 1) % len(self._status_templates)
            await self._set_presence_for_all(template)
        except Exception:
            log.exception("Presence update failed – retrying shortly.")
            await asyncio.sleep(5)
            # Force re-trigger ready logic
            self._ready.clear()
            await self.bot.wait_until_ready()
            self._ready.set()

    async def _set_presence_for_all(self, template: str) -> None:
        total_shards = self.bot.shard_count or 1
        total_guilds = len(self.bot.guilds)
        total_users = sum(g.member_count or 0 for g in self.bot.guilds)
        latency_lookup = self._latency_lookup()

        tasks_ = []

        for shard_id in range(total_shards):
            message = template.format(
                shard=shard_id + 1,
                total=total_shards,
                guilds=total_guilds,
                users=total_users,
                latency=latency_lookup.get(shard_id, int(self.bot.latency * 1000)),
            )

            activity = discord.Activity(
                type=discord.ActivityType.listening,
                name=message,
            )

            tasks_.append(
                self._update_shard_presence(shard_id, activity)
            )

        await asyncio.gather(*tasks_, return_exceptions=True)

    async def _update_shard_presence(self, shard_id: int, activity: discord.Activity) -> None:
        try:
            await asyncio.wait_for(
                self.bot.change_presence(
                    status=discord.Status.online,
                    activity=activity,
                    shard_id=shard_id,  # type: ignore[call-arg]
                ),
                timeout=10,
            )
        except asyncio.TimeoutError:
            log.warning(f"Presence timeout on shard {shard_id}")
        except Exception:
            log.exception(f"Presence update failed on shard {shard_id}")
