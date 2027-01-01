"""Values that several files of this folder share."""

from tests.panel_world import song, world

FRIDAY = {"playlist": "friday", "days": [4], "time": "20:00", "timezone": "Europe/Berlin", "channelId": "11"}

async def planned(**changes):
    service, bot, player = world()
    await bot.playlist_service.save_playlist(1, "friday", [song("Saved")])
    entry = await service.handle(1, "schedule-save", {**FRIDAY, **changes})
    return service, bot, player, entry
