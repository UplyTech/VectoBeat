"""Values that several files of this folder share."""

from tests.panel_world import song, world


def titles(playlist):
    return [entry["title"] for entry in playlist["tracks"]]


async def with_list(*names, **options):
    service, bot, player = world(**options)
    await bot.playlist_service.save_playlist(1, "friday", [song(name) for name in names])
    return service, bot, player, await service.handle(1, "playlist", {"name": "friday"})
