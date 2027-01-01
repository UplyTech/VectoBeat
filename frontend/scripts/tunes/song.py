"""A song that sounds are put into."""

import numpy as np

from tunes.sound import RATE, high, low, rng, times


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
