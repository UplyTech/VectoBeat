"""Loudness and the file."""

import numpy as np

from tunes.sound import RATE, high, low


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
