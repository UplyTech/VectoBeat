"""A licence server of our own for the tests. It signs like the one of UplyTech, with a key made for this run."""

import base64
import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from uplytech_license import b64url_encode, canonical_json_bytes

NUMBER = "lk_test"


class LicenceServer:
    def __init__(self) -> None:
        self.private = Ed25519PrivateKey.generate()
        self.public = b64url_encode(self.private.public_key().public_bytes_raw())
        self.now = datetime(2027, 1, 1, 12, tzinfo=timezone.utc)
        self.key = "VBS-TEST"
        self.seat: Optional[str] = None
        self.away = False
        self.signed = True
        self.refusal: Optional[Tuple[int, str]] = None
        self.expires: Optional[datetime] = None
        self.calls: list[str] = []

    def clock(self) -> datetime:
        return self.now

    def _status(self) -> Dict[str, Any]:
        return {
            "license_id": "lic_1", "product": "vectobeat-server", "type": "perpetual", "status": "active", "tier": "standard", "features": [],
            "expires_at": self.expires and self.expires.isoformat(), "seats": {"total": 1, "used": 1, "available": 0}, "seat_id": 1,
            "grace_period_days": 7, "offline_valid_until": (self.now + timedelta(days=14)).isoformat(),
            "next_check_after": (self.now + timedelta(hours=12)).isoformat(), "max_version": None, "warnings": [],
        }

    def _sign(self, claims: Dict[str, Any]) -> Dict[str, str]:
        payload = canonical_json_bytes(claims)
        return {"alg": "Ed25519", "key_id": NUMBER, "payload": b64url_encode(payload), "signature": b64url_encode(self.private.sign(payload))}

    def _activate(self, body: Dict[str, Any]) -> Tuple[int, Any]:
        fingerprint = body["device"]["fingerprint"]
        if body["license_key"] != self.key:
            return 404, "NotFoundError"
        if self.seat not in (None, fingerprint):
            return 409, "SeatLimitReached"
        self.seat = fingerprint
        claims = {"license_id": "lic_1", "product": "vectobeat-server", "nonce": body["nonce"], "device_fingerprint": fingerprint}
        return 201, {"device_access_token": "a", "device_refresh_token": "r", "expires_in": 60, "seat_id": 1, "license": self._status(),
                     "signed_license": self._sign(claims) if self.signed else None, "warnings": []}

    def send(self, _method: str, url: str, body: Optional[bytes], _headers: Dict[str, str], _timeout: float) -> Tuple[int, str]:
        self.calls.append(url.rsplit("/", 1)[1])
        if self.away:
            return 502, "<html>Bad gateway</html>"
        answer: Tuple[int, Any] = self.refusal or ((200, self._status()) if url.endswith("heartbeat") else self._activate(json.loads(body or b"{}")))
        status, content = answer
        return status, json.dumps({"error": {"code": content, "message": "no"}} if isinstance(content, str) else content)


def bot_token(application: str) -> str:
    return base64.urlsafe_b64encode(application.encode()).decode().rstrip("=") + ".x.y"
