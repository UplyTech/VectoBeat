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
from scipy.signal import butter, lfilter, sosfilt

RATE = 44100
LEAD = 0.25
OUT = Path(__file__).resolve().parent.parent / "public" / "demo"
rng = np.random.default_rng(2021)


def hz(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def times(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def low(x, cut, order=2):
    return sosfilt(butter(order, min(cut, RATE * 0.45), "low", fs=RATE, output="sos"), x)


def high(x, cut, order=2):
    return sosfilt(butter(order, cut, "high", fs=RATE, output="sos"), x)


def band(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], "band", fs=RATE, output="sos"), x)


def saw(freq, t, detune=0.0, phase=0.0):
    """Band limited enough for these registers: a sum of sines up to 9 kHz."""
    f = freq * 2 ** (detune / 1200)
    count = max(1, min(40, int(9000 / f)))
    k = np.arange(1, count + 1)[:, None]
    return (np.sin(2 * np.pi * k * (f * t[None, :] + phase)) / k).sum(0) * 0.6


def shape(t, attack, decay, sustain, length, release):
    env = np.minimum(1, t / max(attack, 1e-4))
    env = env * (sustain + (1 - sustain) * np.exp(-np.maximum(0, t - attack) / decay))
    return env * np.clip((length + release - t) / release, 0, 1)


class Song:
    """A loop: whatever rings past the end comes round at the start."""

    def __init__(self, bpm, bars):
        self.beat = 60 / bpm
        self.length = int(round(bars * 4 * self.beat * RATE))
        self.tracks = {}

    def add(self, track, sound, beat, gain=1.0, pan=0.0):
        mix = self.tracks.setdefault(track, np.zeros((2, self.length)))
        start = int(beat * self.beat * RATE)
        index = (start + np.arange(len(sound))) % self.length
        left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        np.add.at(mix[0], index, sound * gain * left * 1.414)
        np.add.at(mix[1], index, sound * gain * right * 1.414)

    def echo(self, track, beats, back, tone=3500, cross=True):
        dry = self.tracks[track]
        step = int(beats * self.beat * RATE)
        wet = dry.copy()
        for turn in range(1, 6):
            part = np.roll(dry, step * turn, axis=1) * back**turn
            wet += low(part[::-1] if cross and turn % 2 else part, tone)
        self.tracks[track] = wet

    def room(self, track, seconds, amount, tone=5000):
        t = times(seconds)
        tail = rng.standard_normal((2, len(t))) * np.exp(-t / (seconds / 5))
        tail = low(high(tail, 200), tone)
        tail /= np.sqrt((tail**2).sum(1, keepdims=True))
        dry = self.tracks[track]
        spectrum = np.fft.rfft(dry, axis=1) * np.fft.rfft(tail, self.length, axis=1)
        self.tracks[track] = dry + amount * np.fft.irfft(spectrum, self.length, axis=1)

    def duck(self, track, depth, beats=1.0, recover=0.55):
        phase = (np.arange(self.length) / RATE / self.beat) % beats
        self.tracks[track] *= 1 - depth * np.exp(-((phase / recover) ** 2) * 3)

    def mix(self, levels):
        return sum(self.tracks[name] * gain for name, gain in levels.items())


# ------------------------------------------------------------------ drums
def kick(length=0.34, top=170, floor=48, click=0.25, drive=1.4):
    t = times(length)
    sweep = floor + (top - floor) * np.exp(-t / 0.028)
    body = np.sin(2 * np.pi * np.cumsum(sweep) / RATE) * np.exp(-t / (length / 3.2))
    body[: len(times(0.004))] += rng.standard_normal(len(times(0.004))) * click
    return np.tanh(body * drive) * np.clip((length - t) / 0.02, 0, 1)


def snare(length=0.22, tone=190, noise=0.8, bright=6500):
    t = times(length)
    body = np.sin(2 * np.pi * tone * t) * np.exp(-t / 0.05) + 0.5 * np.sin(2 * np.pi * tone * 1.58 * t) * np.exp(-t / 0.03)
    fizz = band(rng.standard_normal(len(t)), 900, bright) * np.exp(-t / (length / 3.5))
    return np.tanh((0.55 * body + noise * fizz) * 1.5)


def clap(length=0.24):
    t = times(length)
    env = sum(np.exp(-np.maximum(0, t - d) / 0.007) * (t >= d) for d in (0, 0.011, 0.023)) + 0.9 * np.exp(-np.maximum(0, t - 0.031) / 0.06) * (t >= 0.031)
    return band(rng.standard_normal(len(t)), 800, 5200) * env * 0.9


def hat(length=0.05, cut=7000):
    t = times(length)
    return high(rng.standard_normal(len(t)), cut) * np.exp(-t / (length / 3)) * 0.6


def crash(length=1.8):
    t = times(length)
    return high(rng.standard_normal(len(t)), 4200) * np.exp(-t / (length / 4)) * 0.6


# ------------------------------------------------------------------ instruments
def electric_piano(note, length, soft=1.0):
    t = times(length + 0.5)
    f = hz(note)
    tine = 1.1 * soft * np.exp(-t / 0.35) * np.sin(2 * np.pi * f * 14 * t) * 0.25
    bell = 1.4 * soft * np.exp(-t / 0.9) * np.sin(2 * np.pi * f * t)
    tone = np.sin(2 * np.pi * f * t + bell + tine) * np.exp(-t / 1.6)
    return tone * shape(t, 0.006, 1.2, 0.5, length, 0.3) * (1 + 0.18 * np.sin(2 * np.pi * 4.6 * t))


def string(note, length, bright=0.5, damp=0.996):
    """Plucked string (Karplus-Strong)."""
    f = hz(note)
    period = int(RATE / f)
    seed = low(rng.uniform(-1, 1, period), 900 + 9000 * bright, 1)
    excitation = np.zeros(int(length * RATE))
    excitation[:period] = seed
    a = np.zeros(period + 2)
    a[0], a[period], a[period + 1] = 1, -damp * 0.5, -damp * 0.5
    return lfilter([1.0], a, excitation) * np.clip((length - times(length)) / 0.03, 0, 1)[: len(excitation)]


def guitar(notes, length, drive=9, mute=False, damp=0.998):
    """A chord through an overdriven amplifier with a speaker behind it."""
    raw = sum(string(n, length, 0.55, 0.985 if mute else damp) for n in notes)
    raw = high(raw, 90)
    dirty = np.tanh(raw * drive + 0.12) - np.tanh(0.12)
    cabinet = low(high(dirty, 95), 4300, 4)
    return cabinet + 0.35 * band(cabinet, 1400, 2800)


def sweep_low(x, start, end, seconds):
    """Low pass whose cut-off falls, in short overlapping pieces."""
    size, hop = 1024, 512
    padded = np.concatenate([np.zeros(hop), x, np.zeros(size)])
    window = np.hanning(size + 1)[:-1]
    freqs = np.fft.rfftfreq(size, 1 / RATE)
    out = np.zeros(len(padded))
    for at in range(0, len(padded) - size, hop):
        now = max(0, at - hop) / RATE
        cut = end + (start - end) * np.exp(-now / seconds)
        gain = 1 / np.sqrt(1 + (freqs / cut) ** 6)
        out[at : at + size] += np.fft.irfft(np.fft.rfft(padded[at : at + size] * window) * gain, size)
    return out[hop : hop + len(x)]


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


TUNES = {"low-tide": low_tide, "last-train": last_train, "rooftop": rooftop, "loose-cable": loose_cable}


def loudness(x):
    """Rough loudness: level above 150 Hz weighted like the ear, over the louder half."""
    ear = high(x, 150) + 0.5 * high(x, 1500)
    size = RATE // 5
    blocks = np.sqrt((ear[:, : ear.shape[1] // size * size].reshape(2, -1, size) ** 2).mean((0, 2)))
    return np.sort(blocks)[len(blocks) // 2 :].mean()


def master(x):
    x = high(x, 28)
    # Small speakers live from the middle: a little less at the bottom, a little more at the top.
    x = x - 0.32 * low(x, 120, 1) + 0.4 * high(x, 2200, 1)
    x = x * (0.17 / loudness(x))
    x = np.tanh(x * 1.1) / 1.1
    return x * min(1.0, 0.89 / np.abs(x).max())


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
