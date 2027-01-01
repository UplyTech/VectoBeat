"""The public keys that prove that a licence comes from UplyTech. The website has the same in lib/license/keys.ts."""

import re
from typing import Dict, Mapping

# Number of the key and the key itself, as the UplyTech API prints them. Public keys are no secret.
BUILT_IN: Dict[str, str] = {}


def public_keys(env: Mapping[str, str]) -> Dict[str, str]:
    """The built-in keys. Only as long as there are none, those of LICENSE_PUBLIC_KEYS (number:key, separated by commas)."""
    if BUILT_IN:
        return dict(BUILT_IN)
    pairs = (pair.strip().partition(":") for pair in env.get("LICENSE_PUBLIC_KEYS", "").split(","))
    return {number: key for number, _, key in pairs if re.fullmatch(r"[\w-]{1,64}", number) and re.fullmatch(r"[\w-]{40,64}=?", key)}
