"""Moves everything away from a music server that is gone."""

from __future__ import annotations

import logging
import asyncio
import inspect
import time

import aiohttp
import lavalink

from src.utils.part import Part

logger = logging.getLogger(__name__)


class Migrating(Part):
    """Moves everything away from a music server that is gone."""

    async def _migrate_players(self, failed_node: lavalink.Node) -> None:
        client = getattr(self.bot, "lavalink", None)
        if not client:
            return

        node_manager = getattr(client, "node_manager", None)
        all_nodes = getattr(node_manager, "nodes", []) if node_manager else []

        players = [
            player
            for player in client.player_manager.players.values()
            if getattr(player, "node", None) is failed_node
        ]
        if not players:
            return

        candidates = self._available_nodes(exclude=failed_node)
        if not candidates:
            log_fn = logger.warning if len(all_nodes) > 1 else logger.info
            log_fn(
                "Unable to migrate %s player(s); no healthy Lavalink nodes available.",
                len(players),
            )
            return

        for player in players:
            current_track = getattr(player, "current", None)
            current_position = int(getattr(player, "position", 0) or 0)
            was_paused = bool(getattr(player, "paused", False))
            remaining = self._player_cooldown_remaining(player)
            if remaining > 0:
                logger.info(
                    "Skipping migration for guild %s; waiting %.1fs to retry after rate limit.",
                    player.guild_id,
                    remaining,
                )
                continue
            target = await self._pick_target_node(failed_node, player, candidates)
            if not target:
                logger.warning(
                    "No available Lavalink node to migrate guild %s after failure.", player.guild_id
                )
                continue

            changer = getattr(player, "change_node", None)
            if not changer:
                continue
            try:
                result = changer(target)
                if inspect.isawaitable(result):
                    await result

                await self._ensure_voice_connected(player)

                if current_track:
                    resume_from = max(0, current_position - 1000)
                    await player.play(track=current_track, start_time=resume_from, no_replace=False)
                    if was_paused:
                        await player.set_pause(True)
                    logger.info(
                        "Migrated player %s to node '%s' and resumed track at %sms.",
                        player.guild_id,
                        target.name,
                        resume_from,
                    )
                elif player.queue:
                    await player.play()
                    logger.info(
                        "Migrated player %s to node '%s' and restarted queued playback.",
                        player.guild_id,
                        target.name,
                    )
                else:
                    logger.info("Migrated player %s to node '%s' (no active track).", player.guild_id, target.name)

                queue_sync = getattr(self.bot, "queue_sync", None)
                if queue_sync:
                    asyncio.create_task(
                        queue_sync.publish_state(
                            player.guild_id,
                            player,
                            "node_failover",
                            {"from": getattr(failed_node, "name", None), "to": target.name},
                        )
                    )
                player.store("migration_cooldown_until", None)
            except (aiohttp.ClientResponseError, aiohttp.ContentTypeError) as exc:
                status = getattr(exc, "status", None)
                if status == 429 or isinstance(exc, aiohttp.ContentTypeError):
                    retry_in = self._rate_limit_cooldown
                    player.store("migration_cooldown_until", time.monotonic() + retry_in)
                    logger.warning(
                        "Rate limited migrating player %s (status=%s). Backing off for %.0fs before retry.",
                        player.guild_id,
                        status or "n/a",
                        retry_in,
                    )
                    continue
                logger.error("Failed to migrate player %s: %s", player.guild_id, exc)
            except Exception as exc:  # pragma: no cover - network and lavalink behaviour
                logger.error("Failed to migrate player %s: %s", player.guild_id, exc)
