"""Values that several files of this folder share."""

import pytest

from src.utils import command_names, i18n, language_files


@pytest.fixture(autouse=True)
def _clean():
    yield
    command_names.numbers.clear()
    i18n.use_names(True)


async def load(bot):
    for path in (language_files.SOURCE_DIR / "commands").glob("*_*.py"):
        if path.stem != "__init__":
            await bot.load_extension(f"src.commands.{path.stem}")
