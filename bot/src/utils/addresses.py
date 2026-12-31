"""Links from strangers: do they lead into the internet, or into our own network?

The music server opens every link it is given. Without this check somebody could use ``/play`` to find
out what answers at which address next to it.
"""

from __future__ import annotations

import asyncio
import ipaddress
import socket
from urllib.parse import urlparse

LOOKUP_SECONDS = 2
OWN_ENDINGS = (".local", ".internal", ".localhost", ".lan", ".home", ".arpa")


def is_link(query: str) -> bool:
    return query.lower().startswith(("http://", "https://"))


def is_public(url: str) -> bool:
    """Return whether an address looks like one in the internet, without asking anybody."""
    try:
        parsed = urlparse(url)
        host = (parsed.hostname or "").rstrip(".")
    except ValueError:
        return False
    if parsed.scheme not in ("http", "https") or not host:
        return False
    try:
        return ipaddress.ip_address(host).is_global
    except ValueError:
        return "." in host and not host.endswith(OWN_ENDINGS)


async def leads_outside(url: str) -> bool:
    """Like ``is_public``, and the name must not stand for an address of our own network either."""
    if not is_public(url):
        return False
    host = (urlparse(url).hostname or "").rstrip(".")
    try:
        found = await asyncio.wait_for(asyncio.get_running_loop().getaddrinfo(host, None, type=socket.SOCK_STREAM), LOOKUP_SECONDS)
    except (OSError, UnicodeError, asyncio.TimeoutError):
        # Nobody knows the name, then the music server will not find it either.
        return True
    return all(ipaddress.ip_address(str(entry[4][0]).split("%")[0]).is_global for entry in found)
