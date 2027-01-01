"""The loud tunes: Rooftop and Loose Cable."""

import numpy as np

from tunes.instruments import clap, crash, guitar, hat, kick, snare, string, sweep_low
from tunes.song import Song
from tunes.sound import hz, low, rng, saw, shape, times


def rooftop():
    """House, 122 beats: four on the floor, off-beat bass, short piano chords."""
    s = Song(122, 8)
    chords = [(41, [60, 63, 67, 70]), (41, [60, 63, 67, 70]), (39, [58, 62, 67, 70]), (36, [58, 63, 67, 72])] * 2
    stabs = (0, 0.75, 1.5, 2.5, 3.25)
    for bar, (root, notes) in enumerate(chords):
        at = bar * 4
        for b in stabs:
            for i, n in enumerate(notes):
                t = times(0.36)
                tone = sum(np.sin(2 * np.pi * hz(n) * k * t * (1 + 0.0004 * k * k)) * np.exp(-t * (3 + 2.2 * k)) / k**0.8 for k in range(1, 9))
                s.add("piano", tone * np.clip((0.34 - t) / 0.06, 0, 1) * np.minimum(1, t / 0.002), at + b, 0.115, -0.3 + 0.2 * i)
        for b, n, l in ((0.5, root, 0.35), (1.5, root, 0.35), (2.25, root + 12, 0.2), (2.5, root, 0.35), (3.5, root + (3 if bar % 2 else 7), 0.35)):
            t = times(l * s.beat + 0.05)
            tone = np.sin(2 * np.pi * hz(n) * t) + 0.45 * sweep_low(saw(hz(n), t), 1500, 160, 0.08)
            s.add("bass", tone * shape(t, 0.004, 0.4, 0.7, l * s.beat, 0.04), at + b, 0.40)
        for b in range(4):
            s.add("kick", kick(0.32, 190, 49, 0.3, 1.6), at + b, 0.78)
            s.add("drums", hat(0.13, 7500), at + b + 0.5, 0.26, 0.15)
        for b in (1, 3):
            s.add("clap", clap(), at + b, 0.42)
        for step in range(16):
            s.add("drums", hat(0.03, 9000), at + step / 4 + (0.02 if step % 2 else 0), 0.07, -0.4)
        t = times(4 * s.beat + 0.3)
        for i, n in enumerate(notes[1:]):
            s.add("pad", low(saw(hz(n), t, -7 + 7 * i), 900) * shape(t, 0.3, 3, 0.9, 4 * s.beat, 0.25), at, 0.04, -0.6 + 0.6 * i)
    for start in (0, 16):
        for b, n, l in ((2, 75, .5), (2.75, 72, .5), (3.5, 70, .5), (6.5, 67, .5), (7.25, 70, .5), (10, 74, .5), (10.75, 70, .5), (11.5, 67, .5), (14, 72, .5), (15, 75, .75)):
            t = times(l * s.beat + 0.3)
            s.add("lead", np.sin(2 * np.pi * hz(n) * t + 1.2 * np.exp(-t / 0.1) * np.sin(4 * np.pi * hz(n) * t)) * np.exp(-t / 0.22), start + b, 0.14, 0.3)
    s.echo("lead", 0.75, 0.45, 2800)
    s.room("clap", 0.7, 0.4)
    s.room("piano", 0.9, 0.25)
    for name, depth in (("pad", 0.75), ("bass", 0.35), ("piano", 0.25)):
        s.duck(name, depth)
    return s.mix({"kick": 1, "drums": 1, "clap": 0.9, "bass": 1, "piano": 1, "pad": 1, "lead": 1})


def loose_cable():
    """Rock, 132 beats: two guitars, a bass and somebody who likes his drum kit."""
    s = Song(132, 8)
    roots = [40, 40, 43, 45, 40, 40, 36, 38]
    riff = [(0, .9, 0), (1, .4, 1), (1.5, .4, 1), (2, .9, 0), (3, .4, 1), (3.5, .45, 0)]
    for bar, root in enumerate(roots):
        at = bar * 4
        for b, l, mute in riff:
            for pan in (-0.75, 0.75):
                notes = [root + 12, root + 19, root + 24] if not mute else [root + 12, root + 19]
                s.add("guitar", guitar(notes, l * s.beat, 7, bool(mute)), at + b + rng.uniform(0, 0.012), 0.17 if mute else 0.20, pan)
        for step in range(8):
            n = root + (0 if step != 7 else 5 if bar % 2 else 3)
            sound = string(n, 0.48 * s.beat, 0.4, 0.997)
            s.add("bass", np.tanh(low(sound, 1600) * 2.2), at + step / 2, 0.34)
        for b in (0, 1.5, 2, 3.5) if bar % 2 else (0, 2, 2.5):
            s.add("drums", kick(0.26, 200, 55, 0.5, 1.8), at + b, 0.72)
        if bar == 7:
            for i, b in enumerate((2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75)):
                s.add("snare", snare(0.18, 200 - 12 * (i // 2), 0.8, 8500), at + b, 0.32 + 0.03 * i, -0.5 + i / 7)
            s.add("snare", snare(0.24, 205, 0.9, 9000), at + 1, 0.55)
        else:
            for b in (1, 3):
                s.add("snare", snare(0.24, 205, 0.9, 9000), at + b, 0.55)
        for step in range(8):
            s.add("cymbals", hat(0.11 if step % 2 else 0.07, 6200), at + step / 2, 0.20 if step % 2 == 0 else 0.13, 0.35)
        if bar in (0, 4):
            s.add("cymbals", crash(), at, 0.26, -0.3)
    tune = [(16, 76, 1.5), (17.5, 74, .5), (18, 71, 1), (19, 74, 1), (20, 76, 1.5), (21.5, 79, .5), (22, 78, .5), (22.5, 76, 1.4), (24, 72, 1.5), (25.5, 76, .5), (26, 79, 1.9), (28, 78, 1), (29, 74, 1), (30, 71, 1.8)]
    for b, n, l in tune:
        s.add("solo", guitar([n], l * s.beat + 0.05, 10, damp=0.9995), b, 0.20, 0.1)
    s.echo("solo", 0.75, 0.28, 2600)
    s.room("snare", 0.8, 0.45)
    s.room("guitar", 0.6, 0.15)
    s.duck("guitar", 0.12, 2)
    return s.mix({"guitar": 0.85, "bass": 1, "drums": 1, "snare": 0.95, "cymbals": 0.8, "solo": 1})
