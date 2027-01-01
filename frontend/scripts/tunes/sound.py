"""Waves, filters and time."""

import numpy as np
from scipy.signal import butter, sosfilt


RATE = 44100
LEAD = 0.25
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
