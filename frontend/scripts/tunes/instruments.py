"""Drums and instruments."""

import numpy as np
from scipy.signal import lfilter

from tunes.sound import RATE, band, high, hz, low, rng, shape, times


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
