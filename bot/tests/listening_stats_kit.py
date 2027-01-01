"""Values that several files of this folder share."""

from datetime import datetime, timezone

NOW = datetime.now(timezone.utc)

def played(title="Low Tide", requester=None, author="Ana"):
    return {"title": title, "author": author, "duration": 200_000, "uri": "https://x", "artworkUrl": None, "requester": requester}


async def listen(service, *people, at=NOW, title="Low Tide"):
    for person in people:
        await service.stats.started(1, played(title, person), at)
