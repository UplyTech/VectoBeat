"""What plays where, per server and per shard."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

import lavalink

from src.services import seats
from src.services.lavalink.player import VectoPlayer
from src.utils.part import Part
from src.utils.tracks import visible_song


class PlayerNumbers(Part):
    """What plays where, per server and per shard."""

    def _player_states(self, players: List[VectoPlayer], listener_map: Dict[int, int]) -> List[Dict[str, Any]]:
        states: List[Dict[str, Any]] = []
        settings_service = getattr(self.bot, "server_settings", None)
        for player in players:
            guild = self.bot.get_guild(player.guild_id)
            track = visible_song(player)
            listeners = listener_map.get(player.guild_id, 0)
            node = getattr(player, "node", None)
            desired_region = None
            if settings_service:
                state = settings_service.cached_state(player.guild_id)
                desired_region = str(state.settings.get("lavalinkRegion") or "auto").lower()
            states.append(
                {
                    "guildId": str(player.guild_id),
                    "guildName": guild.name if guild else None,
                    "isPlaying": bool(getattr(player, "is_playing", False)),
                    "queueLength": self._safe_int(len(getattr(player, "queue", []))),
                    "textChannelId": str(getattr(player, "text_channel_id", "")) if getattr(player, "text_channel_id", None) else None,
                    "voiceChannelId": str(getattr(player, "channel_id", "")) if getattr(player, "channel_id", None) else None,
                    "currentTrack": self._track_payload(track),
                    "listeners": self._safe_int(listeners),
                    "nodeName": getattr(node, "name", None),
                    "nodeRegion": getattr(node, "region", None),
                    "desiredRegion": desired_region,
                }
            )
        return states

    @staticmethod
    def _track_payload(track: Optional[lavalink.AudioTrack]) -> Optional[Dict[str, Any]]:
        if not track:
            return None
        return {
            "title": getattr(track, "title", None),
            "author": getattr(track, "author", None),
            "identifier": getattr(track, "identifier", None),
            "uri": getattr(track, "uri", None),
            "duration": getattr(track, "duration", None),
        }

    def _build_shard_snapshot(self, snapshot: Optional[Dict[int, float]] = None) -> Tuple[List[Dict[str, Any]], int, int]:
        if snapshot:
            latencies: List[Tuple[int, Optional[float]]] = [(sid, lat / 1000.0) for sid, lat in snapshot.items()]
        else:
            latencies = getattr(self.bot, "latencies", [])
        shards: List[Dict[str, Any]] = []
        online = 0
        total = self.bot.shard_count or len(latencies) or 1

        if latencies:
            for shard_id, latency in latencies:
                latency_ms = round(float(latency or 0) * 1000, 2)
                is_online = latency is not None and latency < float("inf")
                if is_online:
                    online += 1
                shards.append(
                    {
                        "id": shard_id,
                        "latency": latency_ms,
                        "online": is_online,
                    }
                )
        else:
            latency_ms = round(float(self.bot.latency or 0) * 1000, 2)
            shards.append({"id": 0, "latency": latency_ms, "online": True})
            online = 1

        return shards, online, total

    def _voice_snapshot(self) -> Tuple[int, int, List[Dict[str, Any]]]:
        voice_clients: List[Any] = [client for bot in (self.bot, *seats.extras(self.bot)) for client in getattr(bot, "voice_clients", [])]
        connections = len(voice_clients)
        listener_total = 0
        detail_map: Dict[Tuple[int, int], Dict[str, Any]] = {}

        for vc in voice_clients:
            channel = getattr(vc, "channel", None)
            if not channel:
                continue
            guild = channel.guild
            members = getattr(channel, "members", []) or []
            listeners = sum(
                1 for member in members if not getattr(member, "bot", False) and member.id != getattr(self.bot.user, "id", None)
            )
            listener_total += listeners
            key = (int(guild.id), int(getattr(channel, "id", 0)))
            detail_map[key] = {
                "guildId": str(guild.id),
                "guildName": getattr(guild, "name", None),
                "channelId": str(getattr(channel, "id", "")),
                "channelName": getattr(channel, "name", None),
                "listeners": self._safe_int(listeners),
            }

        return connections, listener_total, list(detail_map.values())
