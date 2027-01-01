"""Writes the four sample tunes of the home page to public/demo.

    python3 scripts/make-tunes.py [name ...]      needs numpy, scipy and ffmpeg

Everything is calculated here, note by note. No recordings, no samples, so nobody else has rights in it.
Each file holds one loop with a bit of its end in front and a bit of its start behind (LEAD). A player
that repeats any stretch as long as the loop therefore never clicks, however much silence the decoder adds.
Tempo and length have to match lib/sound/tunes.ts, which tests/sound.test.ts checks.
"""

import subprocess
import sys
from pathlib import Path

import numpy as np

from tunes.calm import last_train, low_tide
from tunes.loud import loose_cable, rooftop
from tunes.master import loudness, master
from tunes.sound import LEAD, RATE

OUT = Path(__file__).resolve().parent.parent / "public" / "demo"

TUNES = {"low-tide": low_tide, "last-train": last_train, "rooftop": rooftop, "loose-cable": loose_cable}


if __name__ == "__main__":
    for name in sys.argv[1:] or TUNES:
        loop = master(np.tile(TUNES[name](), 2))  # twice, so that the filters are already running
        size = loop.shape[1] // 2
        loop = loop[:, size:]
        lead = int(LEAD * RATE)
        whole = np.concatenate([loop[:, -lead:], loop, loop[:, :lead]], axis=1)
        pcm = (whole.T * 32767).astype("<i2").tobytes()
        target = OUT / f"{name}.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-c:a", "libmp3lame", "-b:a", "112k", "-map_metadata", "-1", str(target)], input=pcm, check=True)
        print(name, f"{size / RATE:.3f} s", target.stat().st_size, "bytes, peak", round(float(np.abs(loop).max()), 2), "loud", round(float(loudness(loop)), 3))
