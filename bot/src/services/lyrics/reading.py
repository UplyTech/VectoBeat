"""Chooses the right text and reads its times."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from src.services.lyrics.lines import LRC_TAG_PATTERN, LyricLine, LyricsResult
from src.utils.language_files import ENGLISH
from src.utils.i18n import t


class LyricsReading:
    """Chooses the right text and reads its times."""

    def _select_candidate(self, results: List[Dict[str, Any]], duration_ms: Optional[int]) -> Optional[Dict[str, Any]]:
        best: Optional[Dict[str, Any]] = None
        best_score = float("inf")
        for item in results:
            synced = item.get("syncedLyrics")
            if not synced:
                continue
            duration = item.get("duration")
            track_duration = None
            if isinstance(duration, (int, float)):
                track_duration = int(float(duration) * 1000)
            elif isinstance(duration, str):
                try:
                    track_duration = int(float(duration) * 1000)
                except ValueError:
                    track_duration = None

            score = 0.0
            if duration_ms and track_duration:
                score += abs(track_duration - duration_ms)
            if score < best_score:
                best = item
                best_score = score
        return best

    @staticmethod
    def _parse_synced(content: str) -> List[LyricLine]:
        if not content:
            return []
        parsed: List[LyricLine] = []
        for raw_line in content.splitlines():
            raw_line = raw_line.strip()
            if not raw_line:
                continue
            lyric_text = LRC_TAG_PATTERN.sub("", raw_line).strip()
            lyric_text = lyric_text or "♪"
            for match in LRC_TAG_PATTERN.finditer(raw_line):
                minutes = int(match.group(1))
                seconds = int(match.group(2))
                fraction = match.group(3) or "0"
                ms = (minutes * 60 + seconds) * 1000 + int(fraction.ljust(3, "0")[:3])
                parsed.append({"timestamp": ms, "text": lyric_text})
        parsed.sort(key=lambda item: item["timestamp"])

        # Deduplicate timestamps and drop empty payloads
        cleaned: List[LyricLine] = []
        seen_ts = set()
        for item in parsed:
            ts = item["timestamp"]
            if ts in seen_ts:
                continue
            seen_ts.add(ts)
            if item["text"].strip():
                cleaned.append(item)
        return cleaned

    # ------------------------------------------------------------------ formatting
    def snippet(
        self, payload: LyricsResult, position_ms: int, window: int = 1, lang: str = ENGLISH
    ) -> Optional[str]:
        """Render a small lyrics window around ``position_ms``."""
        lines = payload.get("lines") or []
        if not lines:
            return None

        index = self._line_index(lines, position_ms)
        start = max(0, index - window)
        end = min(len(lines), index + window + 1)
        block: List[str] = []
        for offset in range(start, end):
            text = lines[offset]["text"].strip()
            if not text:
                continue
            prefix = "▶" if offset == index else "•"
            block.append(f"{prefix} {text}")

        if not block:
            return None

        snippet_text = "\n".join(block)
        provider_url = payload.get("provider_url")
        if provider_url:
            snippet_text = f"{snippet_text}\n[{t('All lyrics', lang)}]({provider_url})"
        return snippet_text[:1024]

    @staticmethod
    def _line_index(lines: List[LyricLine], position_ms: int) -> int:
        if not lines:
            return 0
        index = 0
        for idx, line in enumerate(lines):
            if position_ms + 500 >= line["timestamp"]:
                index = idx
            else:
                break
        return index
