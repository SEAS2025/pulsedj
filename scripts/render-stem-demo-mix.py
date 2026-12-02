#!/usr/bin/env python3
"""Render 2-minute layered stem demo mix for PulseDJ booth (original, from synth stems)."""

import math
import struct
import wave
from pathlib import Path

SR = 44100
DURATION = 120
ROOT = Path(__file__).resolve().parent.parent / "public" / "audio"
STEMS = ROOT / "stems"
OUT = ROOT / "mixes" / "ceokny9-stem-demo-mix.wav"


def read_wav_mono(path: Path):
    with wave.open(str(path), "r") as w:
        assert w.getnchannels() == 1
        assert w.getsampwidth() == 2
        assert w.getframerate() == SR
        n = w.getnframes()
        raw = w.readframes(n)
    samples = []
    for i in range(0, len(raw), 2):
        samples.append(struct.unpack("<h", raw[i : i + 2])[0] / 32767.0)
    return samples


def loop_sample(data, index):
    return data[index % len(data)]


def smoothstep(t0, t1, t, x0, x1):
    if t <= t0:
        return x0
    if t >= t1:
        return x1
    u = (t - t0) / (t1 - t0)
    u = u * u * (3 - 2 * u)
    return x0 + (x1 - x0) * u


def envelope(t):
    """Per-stem gain 0..1 over timeline in seconds."""
    cabin = 0.55
    if t < 8:
        cabin = smoothstep(0, 8, t, 0, 0.55)
    elif t > 108:
        cabin = smoothstep(108, 118, t, 0.55, 0.08)

    beat = 0.42
    if t < 6:
        beat = smoothstep(0, 6, t, 0, 0.42)
    elif 102 <= t < 106:
        beat = smoothstep(102, 104, t, 0.42, 0.75)
    elif t >= 106:
        beat = 0.78

    radio = 0.0
    if 18 <= t < 32:
        radio = smoothstep(18, 32, t, 0, 0.62)
    elif 32 <= t < 78:
        radio = 0.62
    elif 78 <= t < 88:
        radio = smoothstep(78, 88, t, 0.62, 0.15)
    elif 88 <= t < 102:
        radio = smoothstep(88, 102, t, 0.15, 0)

    jet = 0.0
    if 38 <= t < 100:
        jet = smoothstep(38, 58, t, 0, 0.85) * smoothstep(100, 88, t, 1, 0.05)
    elif 100 <= t < 102:
        jet = smoothstep(100, 102, t, 0.05, 0)

    master = 1.0
    if 100 <= t < 102:
        master = smoothstep(100, 101.2, t, 1, 0.12)
    elif 102 <= t < 103:
        master = 0.12
    elif 103 <= t < 104:
        master = smoothstep(103, 104, t, 0.12, 1)

    return {
        "cabin": cabin * master,
        "beat": beat * master if t < 102 or t >= 103 else beat,
        "radio": radio * master,
        "jet": jet * master,
    }


def main():
    files = {
        "cabin": STEMS / "cabin-noise.wav",
        "beat": STEMS / "lofi-beat.wav",
        "radio": STEMS / "radio-chatter.wav",
        "jet": STEMS / "jet-engine.wav",
    }
    for k, p in files.items():
        if not p.exists():
            raise SystemExit(f"Missing stem: {p}")

    stems = {k: read_wav_mono(p) for k, p in files.items()}
    n = int(DURATION * SR)
    mix = [0.0] * n

    for i in range(n):
        t = i / SR
        env = envelope(t)
        s = (
            loop_sample(stems["cabin"], i) * env["cabin"]
            + loop_sample(stems["beat"], i) * env["beat"]
            + loop_sample(stems["radio"], i) * env["radio"]
            + loop_sample(stems["jet"], i) * env["jet"]
        )
        mix[i] = s

    peak = max(0.001, max(abs(x) for x in mix))
    scale = 0.92 / peak
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT), "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = bytearray()
        for s in mix:
            v = int(max(-32767, min(32767, s * scale * 32767)))
            frames += struct.pack("<h", v)
        w.writeframes(frames)
    print("wrote", OUT, DURATION, "s")


if __name__ == "__main__":
    main()
