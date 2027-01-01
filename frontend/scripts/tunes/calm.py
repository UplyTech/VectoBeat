"""The calm tunes: Low Tide and Last Train."""

import numpy as np

from tunes.instruments import electric_piano, hat, kick, snare, sweep_low
from tunes.song import Song
from tunes.sound import RATE, band, hz, low, rng, saw, shape, times


# ------------------------------------------------------------------ the four tunes
def low_tide():
    """Lo-fi, 78 beats: soft keys, a lazy drummer, a bit of dust."""
    s = Song(78, 8)
    chords = [(41, [57, 60, 64, 67]), (40, [55, 59, 62, 67]), (38, [53, 57, 60, 64]), (43, [53, 59, 62, 64])] * 2
    tune = [(0.5, 76), (1.5, 74), (2, 72), (3.5, 69), (4.5, 71), (5.5, 74), (7, 67), (8.5, 72), (9, 74), (10, 76), (11.5, 69), (13, 71), (14, 69), (15, 67)]
    for bar, (root, notes) in enumerate(chords):
        at = bar * 4
        for i, n in enumerate(notes):
            s.add("keys", electric_piano(n, 2.4 * s.beat), at + 0.03 * i, 0.20, -0.25 + 0.17 * i)
            s.add("keys", electric_piano(n, 1.0 * s.beat, 0.7), at + 2.58 + 0.02 * i, 0.13, -0.25 + 0.17 * i)
        for b, n, l in ((0, root, 1.4), (1.75, root, 0.5), (2.5, root + 7, 0.9), (3.6, root + 12 if bar % 2 else root + 5, 0.35)):
            t = times(l * s.beat + 0.1)
            s.add("bass", np.sin(2 * np.pi * hz(n - 12 if n > 43 else n) * t + 0.4 * np.sin(2 * np.pi * hz(n - 12 if n > 43 else n) * t)) * shape(t, 0.01, 0.5, 0.6, l * s.beat, 0.08), at + b, 0.42)
        for b in (0, 1.62, 2.5) if bar % 2 else (0, 2.5):
            s.add("drums", kick(0.3, 130, 50, 0.1, 1.2), at + b, 0.62)
        for b in (1, 3):
            s.add("drums", low(snare(0.2, 180, 0.7, 5000), 5500), at + b + 0.035, 0.34)
        for step in range(8):
            s.add("drums", hat(0.045, 6500), at + step / 2 + (0.09 if step % 2 else 0.01), 0.10 if step % 2 else 0.15, 0.3)
    for start in (0, 16):
        for b, n in tune:
            s.add("lead", electric_piano(n, 0.8 * s.beat, 0.45), start + b + 0.03, 0.13 if start else 0.10, 0.25)
    s.echo("lead", 0.75, 0.35, 2200)
    s.room("keys", 1.6, 0.35, 3000)
    dust = np.zeros(s.length)
    dust[rng.integers(0, s.length, 420)] = rng.uniform(-1, 1, 420)
    s.tracks["dust"] = np.stack([band(np.roll(dust, k), 1200, 6000) * 0.12 + low(rng.standard_normal(s.length), 900) * 0.004 for k in (0, 41)])
    s.duck("keys", 0.18, 2)
    mix = s.mix({"keys": 1, "bass": 0.9, "drums": 1, "lead": 1, "dust": 1})
    return low(mix, 9000)


def last_train():
    """Synthwave, 104 beats: running bass, wide pads, big snare."""
    s = Song(104, 8)
    chords = [(33, [57, 60, 64]), (29, [57, 60, 65]), (36, [55, 60, 64]), (31, [55, 59, 62])] * 2
    for bar, (root, notes) in enumerate(chords):
        at = bar * 4
        t = times(4 * s.beat + 0.4)
        for i, n in enumerate(notes + [notes[0] + 12]):
            for d, p in ((-9, -0.8), (7, 0.8), (0, 0)):
                voice = low(saw(hz(n), t, d, rng.random()), 1700)
                s.add("pad", voice * shape(t, 0.12, 2, 0.8, 4 * s.beat, 0.35), at, 0.052, p)
        for step in range(8):
            l = 0.42 * s.beat
            t2 = times(l + 0.05)
            n = root + (12 if step % 2 else 0)
            sound = sweep_low(saw(hz(n), t2) + 0.6 * saw(hz(n), t2, 6), 2400, 220, 0.09)
            s.add("bass", sound * shape(t2, 0.003, 0.3, 0.6, l, 0.04), at + step / 2, 0.30)
        for step in range(16):
            n = (notes + [notes[1] + 12])[(step * 3) % 4] + 12
            t3 = times(0.3)
            s.add("arp", low(saw(hz(n), t3), 3600) * np.exp(-t3 / 0.09), at + step / 4, 0.085, 0.5 if step % 2 else -0.5)
        for b in (0, 2) if bar != 7 else (0, 1.5, 2):
            s.add("drums", kick(0.32, 180, 50, 0.3, 1.7), at + b, 0.72)
        for b in (1, 3):
            s.add("snare", snare(0.3, 185, 0.9, 8000), at + b, 0.44)
        for step in range(8):
            s.add("drums", hat(0.04, 8000), at + step / 2, 0.13, 0.2)
    tune = [(0, 76, 1.5), (1.5, 74, .5), (2, 72, 1), (3, 74, 1), (4, 72, 1.5), (5.5, 69, 2), (8, 67, 1.5), (9.5, 72, .5), (10, 76, 1.5), (12, 74, 2.5), (15, 71, 1)]
    for start, octave in ((0, 0), (16, 0)):
        for b, n, l in tune:
            t = times(l * s.beat + 0.25)
            vib = 1 + 0.004 * np.sin(2 * np.pi * 5.3 * t) * np.clip(t * 2, 0, 1)
            phase = np.cumsum(hz(n + octave) * vib) / RATE
            tone = sum(np.sin(2 * np.pi * k * phase) / k for k in range(1, 12))
            s.add("lead", low(tone, 3800) * shape(t, 0.02, 0.8, 0.7, l * s.beat, 0.2), start + b, 0.085 if start else 0.06)
    s.echo("lead", 0.75, 0.42)
    s.echo("arp", 0.75, 0.38)
    s.room("snare", 1.0, 0.7, 5000)
    s.room("pad", 1.8, 0.4)
    s.duck("pad", 0.4, 2)
    return s.mix({"pad": 1, "bass": 0.95, "arp": 0.9, "drums": 1, "snare": 0.9, "lead": 1.05})
