"""Large classes are put together from parts, one file each, e.g. ``class PanelService(Dispatching, Undoing)``."""

from typing import TYPE_CHECKING, Any


class Part:
    """One of these parts. What it takes from the others is only there when they are put together, so the type check lets it pass."""

    if TYPE_CHECKING:

        def __getattr__(self, name: str) -> Any: ...


if TYPE_CHECKING:
    from discord.ext.commands import Cog as _Cog
else:
    _Cog = object


class CommandPart(Part, _Cog):
    """A part with commands. The whole is a ``commands.Cog``."""
