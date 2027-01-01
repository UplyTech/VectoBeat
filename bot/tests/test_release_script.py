"""scripts/release.py: one version in all files, and notes that fit the tag."""

import importlib.util
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
if not (ROOT / "scripts" / "release.py").exists():
    pytest.skip("only in the whole repository", allow_module_level=True)
spec = importlib.util.spec_from_file_location("release", ROOT / "scripts" / "release.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


@pytest.fixture
def copy(tmp_path):
    for name in [*release.PLACES, "CHANGELOG.md"]:
        (tmp_path / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / name, tmp_path / name)
    (tmp_path / "CHANGELOG.md").write_text("# Changelog\n\n## [Unreleased]\n\n### Added\n\n- New.\n\n## [1.0.0]\n\n- Old.\n", encoding="utf-8")
    return tmp_path


def test_prepare_changes_every_place_and_nothing_else(copy):
    release.prepare(copy, "98.7.6", "2027-01-02")
    for name in release.PLACES:
        before, after = (ROOT / name).read_text().splitlines(), (copy / name).read_text().splitlines()
        changed = [new for old, new in zip(before, after, strict=True) if old != new]
        assert changed and all("98.7.6" in line for line in changed), name
    assert json.loads((copy / "frontend/package-lock.json").read_text())["packages"][""]["version"] == "98.7.6"
    text = release.notes(copy, "v98.7.6")
    assert "- New." in text and "Old" not in text
    assert "## [98.7.6] - 2027-01-02" in (copy / "CHANGELOG.md").read_text()


def test_a_tag_that_does_not_fit_stops(copy):
    with pytest.raises(SystemExit, match="package.json"):
        release.notes(copy, "v98.7.6")
    release.prepare(copy, "98.7.6", "2027-01-02")
    # Prepared twice: the first time stays as it is.
    with pytest.raises(SystemExit):
        release.prepare(copy, "98.7.6", "2027-01-03")
    # Nothing written down since then: only packages have changed.
    release.prepare(copy, "98.7.7", "2027-01-03")
    assert "Updated packages" in release.notes(copy, "v98.7.7")


def test_the_next_version_follows_from_what_has_changed(copy):
    def git(*words):
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t.test", *words], cwd=copy, check=True, capture_output=True)

    def commit():
        git("add", "-A")
        git("commit", "-qm", "x")

    release.prepare(copy, "1.2.3", "2027-01-01")
    git("init", "-q")
    commit()
    git("tag", "v1.2.4")
    assert release.upcoming(copy) == ""
    (copy / "docs").mkdir()
    (copy / "docs/a.md").write_text("text", encoding="utf-8")
    commit()
    assert release.upcoming(copy) == "", "only the documentation"
    (copy / "code.py").write_text("1", encoding="utf-8")
    commit()
    # The tag is further than the files.
    assert release.upcoming(copy) == "1.2.5"
    assert release.following("1.2.9", "### Fixed\n- x\n### Added\n- y") == "1.3.0"
