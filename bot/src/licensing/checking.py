"""One check: the stored licence, the licence server, and what follows from both."""

import hashlib
import logging
from pathlib import Path
from typing import Any, Callable, Mapping, Optional

from uplytech_license import ApiError, FileStorage, InvalidKeyError, LicenseClient, LicenseError, LicenseState

from src.licensing.decision import Standing, is_refusal, standing
from src.licensing.identity import identity
from src.licensing.keys import public_keys

logger = logging.getLogger("VectoBeat.Licence")
PRODUCT = "vectobeat-server"
API = "https://api.uplytech.de"


def create_client(env: Mapping[str, str], application: str, version: str, folder: Path, **extra: Any) -> LicenseClient:
    """A new licence key gets a file of its own, so that an old licence does not count for it."""
    name = hashlib.sha256(env.get("VECTOBEAT_LICENSE_KEY", "").strip().encode()).hexdigest()[:12]
    return LicenseClient(
        api_base_url=env.get("LICENSE_API_URL", "").strip() or API,
        product_slug=PRODUCT,
        app_version=version,
        public_keys=public_keys(env),
        storage=FileStorage(folder / f"licence-{name}.sealed"),
        device=identity(application),
        request_timeout=8.0,
        **extra,
    )


class Checker:
    """Blocks while it asks the server, so the bot calls it in a thread."""

    def __init__(self, client: LicenseClient, key: str) -> None:
        self.client = client
        self.key = key.strip()
        self._unreachable = False

    def check(self) -> Standing:
        if not self.key:
            return Standing(False, "no_key")
        if not self.client.public_keys:
            return Standing(False, "no_public_key", "locked")
        self._unreachable = False
        now = self.client.load()
        stored = now.state is not LicenseState.NOT_ACTIVATED
        refused = self._ask(self.client.heartbeat) if stored and now.should_check_in else None
        if refused or not stored:
            # No licence yet, or the server no longer wants the stored one. The key decides.
            refused = self._ask(lambda: self.client.activate(self.key))
        if not refused and self.client.snapshot and not self.client.verify_cached_signature():
            refused = "bad_signature"  # also when the answer had none at all
        if refused:
            self.client.reset()
            return Standing(False, refused, "locked")
        return standing(self.client.evaluation.state, unreachable=self._unreachable)

    def _ask(self, question: Callable[[], Any]) -> Optional[str]:
        """The reason of a refusal, or None."""
        try:
            question()
        except InvalidKeyError:
            return "invalid_key"
        except ApiError as error:
            if is_refusal(error):
                return error.code
            self._unreachable = True
        except LicenseError as error:
            logger.warning("No usable answer of the licence server: %s", type(error).__name__)
            self._unreachable = True
        except OSError as error:
            logger.warning("The licence cannot be stored: %s", type(error).__name__)
        return None
