"""What is sent about a queue."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, TypedDict


class TrackSnapshot(TypedDict):
    title: str
    author: str
    duration: int
    uri: Optional[str]
    artworkUrl: Optional[str]
    source: Optional[str]
    requester: Optional[str]


class QueueSnapshot(TypedDict):
    nowPlaying: Optional[TrackSnapshot]
    queue: List[TrackSnapshot]
    paused: bool
    volume: Optional[int]


class SyncPayload(QueueSnapshot):
    guildId: str
    updatedAt: str
    reason: str
    metadata: Dict[str, Any]
