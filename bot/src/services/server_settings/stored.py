"""Keeps the defaults of the owner over a restart."""

from __future__ import annotations

import json

import aiofiles

from src.utils.part import Part


class Stored(Part):
    """Keeps the defaults of the owner over a restart."""

    # ------------------------------------------------------------------ global default persistence helpers
    def _restore_global_defaults(self) -> None:
        """Load last-applied global defaults from disk so they survive restarts."""
        try:
            if self._defaults_path.exists():
                raw = json.loads(self._defaults_path.read_text("utf-8"))
                if isinstance(raw, dict):
                    self._global_defaults = raw
                    self.logger.info("Restored %s global bot defaults from disk.", len(raw))
        except Exception as exc:  # pragma: no cover - defensive
            self.logger.warning("Failed to restore global defaults: %s", exc)

    async def _persist_global_defaults(self) -> None:
        """Persist global defaults to disk for reuse after bot restarts."""
        try:
            if not self._defaults_path.parent.exists():
                self._defaults_path.parent.mkdir(parents=True, exist_ok=True)
            async with aiofiles.open(self._defaults_path, "w", encoding="utf-8") as f:
                await f.write(json.dumps(self._global_defaults, indent=2, sort_keys=True))
        except Exception as exc:  # pragma: no cover - best-effort persistence
            self.logger.debug("Unable to persist global defaults: %s", exc)
