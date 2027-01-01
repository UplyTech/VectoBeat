"""Puts the whole answer for the website together."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict

from src.services import seats
from src.services.health_service import HealthState
from src.utils.part import Part


class Payload(Part):
    """Puts the whole answer for the website together."""

    def _build_payload(self) -> Dict[str, Any]:
        self._prune_events()
        guilds = getattr(self.bot, "guilds", [])
        guild_ids = []
        guild_payload = []
        
        for guild in guilds:
            try:
                g_id = str(guild.id)
                guild_ids.append(g_id)
                icon_url = None
                if getattr(guild, "icon", None):
                    icon_url = guild.icon.url
                
                guild_payload.append({
                    "id": g_id,
                    "name": guild.name,
                    "memberCount": guild.member_count or len(getattr(guild, "members", [])) or 0,
                    "icon": icon_url,
                })
            except Exception:
                continue

        lavalink_client = getattr(self.bot, "lavalink", None)
        players = list(lavalink_client.player_manager.players.values()) if lavalink_client else []
        for extra in seats.extras(self.bot):
            players += extra.lavalink.player_manager.players.values()
        active_players = sum(1 for player in players if getattr(player, "is_playing", False))
        queue_tracks = sum(len(getattr(player, "queue", [])) for player in players)
        voice_connections, listener_count, listener_detail = self._voice_snapshot()
        self._record_listener_sample(listener_count)
        listener_peak_24h, listener_sum_24h = self._listener_window()
        latency_avg_ms, latency_best_ms, latency_p95_ms, shard_lookup, loop_lag_ms = self._latency_snapshot()
        shards, shards_online, shards_total = self._build_shard_snapshot(shard_lookup)
        commands, commands_version = self._command_reference()
        uptime_seconds = round(HealthState.uptime(), 2)
        uptime_percent = round(HealthState.uptime_percent(), 2)
        listener_map = {int(detail["guildId"]): detail["listeners"] for detail in listener_detail}
        player_states = self._player_states(players, listener_map)
        commands_24h = len(self._command_events)
        incidents_24h = len(self._incident_events)
        predictive_health = getattr(self.bot, "predictive_health", None)
        health_score = getattr(predictive_health, "health_score", 100) if predictive_health else 100

        payload: Dict[str, Any] = {
            "updatedAt": datetime.now(timezone.utc).isoformat(),
            "healthScore": health_score,
            "guildCount": len(guilds),
            "guildIds": guild_ids,
            "knownGuildIds": guild_ids,
            "guilds": guild_payload,
            "servers": guild_payload,
            "players": self._safe_int(len(players)),
            "activePlayers": self._safe_int(active_players),
            "listeners": self._safe_int(listener_count),
            "currentListeners": self._safe_int(listener_count),
            "activeListeners": self._safe_int(listener_count),
            "queueTracks": self._safe_int(queue_tracks),
            "queueLength": self._safe_int(queue_tracks),
            "voiceConnections": self._safe_int(voice_connections),
            "activeVoice": self._safe_int(voice_connections),
            "connectedVoiceChannels": self._safe_int(voice_connections),
            "listeners24h": listener_sum_24h,
            "listenerPeak24h": listener_peak_24h,
            "totalStreams": self._streams_total,
            "streams": self._streams_total,
            "streamCount": self._streams_total,
            "licence": self.bot.licensing.standing.reason if hasattr(self.bot, "licensing") else None,
            "uptimeSeconds": uptime_seconds,
            "uptime": uptime_seconds,
            "uptimePercent": uptime_percent,
            "uptimePercentage": uptime_percent,
            "uptime_percent": uptime_percent,
            "latency": round(latency_avg_ms, 2),
            "averageLatency": round(latency_avg_ms, 2),
            "latencyMs": round(latency_avg_ms, 2),
            "latencyBest": round(latency_best_ms, 2),
            "latencyP95": round(latency_p95_ms, 2),
            "loopLagMs": round(loop_lag_ms, 2) if loop_lag_ms is not None else None,
            "shardsOnline": shards_online,
            "shardsTotal": shards_total,
            "shardCount": shards_total,
            "shards": shards,
            "incidents24h": incidents_24h,
            "incidents": incidents_24h,
            "incidentsTotal": self._incidents_total,
            "commands24h": commands_24h,
            "commandCount24h": commands_24h,
            "commandsTotal": self._commands_total,
            "commands": commands,
            "commandsVersion": commands_version,
            "playersDetail": player_states,
            "listenerDetail": listener_detail,
            "isOnline": True,
            "onlineSince": self._online_since,
        }

        if lavalink_client:
            payload["nodes"] = [
                {
                    "name": node.name,
                    "available": node.available,
                    "players": self._safe_int(node.stats.players if node.stats else 0),
                    "playingPlayers": self._safe_int(node.stats.playing_players if node.stats else 0),
                    "region": getattr(node, "region", None),
                }
                for node in lavalink_client.node_manager.nodes
            ]

        payload["latency"] = round(self._safe_float(payload.get("latency"), 0.0), 2)
        payload["averageLatency"] = payload["latency"]
        payload["latencyMs"] = payload["latency"]
        return self._sanitize(payload)
