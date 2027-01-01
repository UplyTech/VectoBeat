"""What a licence is bound to: the Discord application of this bot.

It stays the same when the server or the container changes, and nobody can have it without the token of
the bot. So a copied licence, or a copied file with one, is of no use to another bot.
"""

import base64
import binascii
import hashlib
import re
from typing import Optional

from uplytech_license import DeviceIdentity


def application_id(token: str) -> Optional[str]:
    """The first part of a bot token is the number of its application."""
    first = token.strip().split(".")[0]
    try:
        number = base64.urlsafe_b64decode(first + "=" * (-len(first) % 4)).decode("ascii")
    except (binascii.Error, ValueError):
        return None
    return number if re.fullmatch(r"\d{15,22}", number) else None


def identity(application: str) -> DeviceIdentity:
    fingerprint = hashlib.sha256(f"vectobeat:bot:{application}".encode()).hexdigest()
    return DeviceIdentity(fingerprint=fingerprint, name=f"VectoBeat bot {application}", platform="discord")
