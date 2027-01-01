"""The finished packages are the ones that were checked in, and a deploy notices a missing licence."""

import hashlib
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from env_checks import check_licence  # noqa: E402


@pytest.mark.parametrize("folder", ["bot/vendor", "frontend/vendor"])
def test_the_packages_have_their_checksum(folder: str) -> None:
    lines = (ROOT / folder / "SHA256SUMS").read_text(encoding="utf-8").split("\n")
    sums = {name: value for value, name in (line.split() for line in lines if line)}
    found = {file.name: hashlib.sha256(file.read_bytes()).hexdigest() for file in (ROOT / folder).iterdir() if file.suffix in {".whl", ".tgz"}}
    assert found and found == sums


@pytest.mark.parametrize("address", ["http://localhost:3050", "http://192.168.1.4", "http://music.local", ""])
def test_the_own_network_needs_no_licence(address: str) -> None:
    assert check_licence({"NEXT_PUBLIC_URL": address}) == []


def test_a_public_address_needs_one() -> None:
    env = {"NEXT_PUBLIC_URL": "https://music.example.org", "LICENSE_PUBLIC_KEYS": "lk:" + "a" * 43}
    assert ["VECTOBEAT_LICENSE_KEY" in error for error in check_licence(env)] == [True]
    assert check_licence({**env, "VECTOBEAT_LICENSE_KEY": "VBS-1"}) == []
    broken = check_licence({**env, "VECTOBEAT_LICENSE_KEY": "VBS-1", "LICENSE_PUBLIC_KEYS": "lk:" + "a" * 39})
    assert ["incomplete" in error for error in broken] == [True]
