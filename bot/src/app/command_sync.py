"""Sends the commands to Discord when they have changed."""

import hashlib
import json
import logging
from typing import Any, List, cast

import discord

from src.utils import command_names
from src.utils.i18n import learn_commands, use_names
from src.utils.part import Part


class CommandSync(Part):
    """Sends the commands to Discord when they have changed."""

    async def _commands_mark(self) -> str:
        """Changes with every name and text of the slash commands in any language."""
        settings: Any = self.get_cog("SettingsCommands")
        if settings:
            settings.offer_languages()
        payload = [await command.get_translated_payload(self.tree, cast(Any, self.tree.translator)) for command in self.tree._get_all_commands()]
        return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()

    async def texts_changed(self) -> None:
        """New translations were accepted. The commands go to Discord again only if one of their texts is new."""
        if self._commands_sent is None:
            return
        names = use_names(True)
        if await self._commands_mark() == self._commands_sent:
            use_names(names)
            return
        await self._sync_application_commands()

    async def _sync_application_commands(self) -> None:
        """Register the slash commands. If Discord refuses the translated names, they go there in English."""
        if not self.logger:
            self.logger = logging.getLogger("VectoBeat")
        learn_commands(self.tree)
        use_names(True)
        self._commands_sent = await self._commands_mark()
        try:
            await self._send_commands()
        except discord.HTTPException as exc:
            if exc.status != 400:
                raise
            self.logger.error("Discord refuses the translated command names, they stay English: %s", exc)
            use_names(False)
            await self._send_commands()

    async def _send_commands(self) -> None:
        """Safely sync slash commands while preserving required entry-point commands."""
        assert self.logger is not None

        if self._entrypoint_payloads:
            await self._sync_preserving_entry_points(use_cached=True)
            return

        try:
            command_names.remember_numbers(await self.tree.sync())
            self.logger.info("Slash commands synced.")
            await self.bot_list.sync_commands()
            return
        except discord.HTTPException as exc:
            if exc.status == 400 and exc.code == 50240:
                await self._sync_preserving_entry_points()
                return
            raise

    async def _get_preserved_entry_commands(self, commands: list[discord.app_commands.Command | discord.app_commands.Group], use_cached: bool) -> tuple[List[dict], List[str]]:
        if use_cached and self._entrypoint_payloads:
            preserved_payloads = list(self._entrypoint_payloads)
            preserved_names = [item.get("name", "unknown") for item in preserved_payloads]
            return preserved_payloads, preserved_names

        existing = await self.tree.fetch_commands()
        local_keys = {self._command_signature(command) for command in commands}
        preserved_payloads = []
        preserved_names = []

        for remote in existing:
            key = self._command_signature(remote)
            if key not in local_keys:
                data = remote.to_dict()
                preserved_payloads.append(data)  # type: ignore[arg-type]
                preserved_names.append(remote.name)

        self._entrypoint_payloads = preserved_payloads
        return preserved_payloads, preserved_names

    async def _sync_preserving_entry_points(self, *, use_cached: bool = False) -> None:
        """Include remote-only entry commands so Discord does not reject bulk updates."""
        assert self.application_id is not None
        translator = self.tree.translator
        commands = self.tree._get_all_commands()
        if translator:
            payload = [await command.get_translated_payload(self.tree, translator) for command in commands]
        else:
            payload = [command.to_dict(self.tree) for command in commands]

        preserved_payloads, preserved_names = await self._get_preserved_entry_commands(commands, use_cached)
        payload.extend(preserved_payloads)

        if preserved_names and self.logger:
            self.logger.warning(
                "Preserving remote entry-point commands during sync: %s", ", ".join(sorted(set(preserved_names)))
            )
        elif not preserved_payloads and self.logger:
            self.logger.warning("Entry-point sync error detected but no remote commands were found to preserve.")

        for command_payload in payload:
            command_payload.pop("integration_types", None)
            command_payload.pop("contexts", None)

        await self.tree._http.bulk_upsert_global_commands(self.application_id, payload=payload)
        if self.logger:
            self.logger.info(
                "Slash commands synced (%s preserved entry commands).",
                len(preserved_payloads),
            )
        await self.bot_list.sync_commands()

    @staticmethod
    def _command_signature(command: Any) -> tuple[str, int]:
        name = getattr(command, "name", "unnamed")
        raw_type = getattr(command, "type", None)
        if isinstance(raw_type, discord.AppCommandType):
            type_value = int(raw_type.value)
        elif isinstance(raw_type, int):
            type_value = int(raw_type)
        else:
            type_value = 1  # default to slash command
        return str(name), type_value
