#!/usr/bin/env python3
"""Synthesize separate booth stems (WAV loops). Original — no copyrighted samples."""

import math
import struct
import wave
from pathlib import Path

SR = 44100
STEM_DIR = Path(__file__).resolve().parent.parent / "public" / "audio" / "stems"


def write_wav(path: Path, samples):
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = max(0.001, max(abs(s) for s in samples))
    scale = 0.92 / peak
    with wave.open(str(path), "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = bytearray()
        for s in samples:
            v = int(max(-32767, min(32767, s * scale * 32767)))
            frames += struct.pack("<h", v)
        w.writeframes(frames)


def noise(n, seed=0):
    x = seed & 0xFFFFFFFF
    out = []
    for _ in range(n):
        x = (1103515245 * x + 12345) & 0x7FFFFFFF
        out.append((x / 0x7FFFFFFF) * 2 - 1)
    return out


def sine(freq, t):
    return math.sin(2 * math.pi * freq * t)


def env_adsr(i, n, a=0.01, d=0.05, s=0.7, r=0.08):
    a_n = int(a * SR)
    d_n = int(d * SR)
    r_n = int(r * SR)
    if i < a_n:
        return i / max(1, a_n)
    if i < a_n + d_n:
        return 1 - (1 - s) * (i - a_n) / max(1, d_n)
    if i < n - r_n:
        return s
    if i < n:
        return s * (n - i) / max(1, r_n)
    return 0


def lpf(signal, cutoff=800):
    out = []
    rc = 1 / (2 * math.pi * cutoff)
    dt = 1 / SR
    alpha = dt / (rc + dt)
    y = 0.0
    for x in signal:
        y = y + alpha * (x - y)
        out.append(y)
    return out


def crossfade_loop(samples, fade_ms=40):
    fade = int(fade_ms * SR / 1000)
    n = len(samples)
    if fade * 2 >= n:
        return samples
    out = samples[:]
    for i in range(fade):
        t = i / fade
        out[i] = out[i] * t + out[n - fade + i] * (1 - t)
        out[n - fade + i] = out[n - fade + i] * t + samples[i] * (1 - t)
    return out


def stem_jet_engine():
    """Loopable turbine idle + subtle whine (no takeoff blast — DJ raises fader)."""
    n = int(16 * SR)
    rng = lpf(noise(n, 7), 700)
    out = []
    for i in range(n):
        t = i / SR
        turbine = sine(88 + sine(0.25, t) * 5, t) * 0.32
        harmonics = sine(176, t) * 0.1 + sine(264, t) * 0.05
        out.append(turbine + harmonics + rng[i] * 0.28)
    return crossfade_loop(out)


def stem_radio_chatter():
    """ATC + pilot phrases with radio band noise (loopable)."""
    n = int(24 * SR)
    rng = lpf(noise(n, 42), 2800)
    out = [0.0] * n
    phrases = [
        (1.0, 2.6, 185, 310),
        (3.2, 4.8, 200, 330),
        (6.0, 7.4, 175, 300),
        (8.5, 10.0, 190, 320),
        (11.2, 12.8, 210, 340),
        (14.0, 15.5, 180, 305),
        (17.0, 18.6, 195, 325),
        (19.8, 21.5, 205, 335),
    ]
    for t0, t1, f0, f1 in phrases:
        i0, i1 = int(t0 * SR), int(t1 * SR)
        for i in range(i0, min(i1, n)):
            t = i / SR
            f = f0 + (f1 - f0) * ((i - i0) / max(1, i1 - i0))
            mod = 0.35 + 0.65 * abs(sine(4.2, t - t0))
            carrier = sine(f, t) * mod + sine(f * 1.01, t) * 0.25
            gate = env_adsr(i - i0, i1 - i0, 0.02, 0.05, 0.88, 0.05)
            out[i] += carrier * gate * 0.5 + rng[i] * gate * 0.38
    return crossfade_loop(lpf(out, 3400))


def stem_cabin_noise():
    """Deep rumble + pressurized air hiss."""
    n = int(20 * SR)
    rng = lpf(noise(n, 21), 140)
    hiss = lpf(noise(n, 88), 4200)
    out = []
    for i in range(n):
        t = i / SR
        sub = sine(36 + sine(0.07, t) * 2.5, t) * 0.5
        sub2 = sine(54, t) * 0.18
        out.append(sub + sub2 + rng[i] * 0.2 + hiss[i] * 0.06)
    return crossfade_loop(out)


def kick(i, bpm=82):
    beat = int(SR * 60 / bpm)
    phase = i % beat
    if phase < int(0.04 * SR):
        f = 150 * math.exp(-phase / (SR * 0.025))
        return sine(f, i / SR) * math.exp(-phase / (SR * 0.05)) * 0.95
    return 0.0


def hat(i, bpm=82):
    beat = int(SR * 60 / bpm)
    pos = i % beat
    if pos < int(0.007 * SR):
        return noise(1, i)[0] * 0.38
    if pos == beat // 2:
        return noise(1, i + 2)[0] * 0.24
    return 0.0


def stem_lofi_beat(bpm=82, bars=8):
    """Kick + hats only — exact bar loop for seamless repeat."""
    n = int(bars * 4 * (60 / bpm) * SR)
    vinyl = lpf(noise(n, 303), 5500)
    out = []
    for i in range(n):
        out.append(kick(i, bpm) + hat(i, bpm) + vinyl[i] * 0.035)
    return out


def stem_synergy_beat(bpm=98, bars=8):
    """Cardio / Synergy-phase kick + hats (~98–100 BPM)."""
    n = int(bars * 4 * (60 / bpm) * SR)
    out = []
    for i in range(n):
        k = kick(i, bpm) * 1.05
        h = hat(i, bpm) * 1.1
        beat_len = int(SR * 60 / bpm)
        pos = i % beat_len
        if pos == beat_len // 4:
            h += noise(1, i + 9)[0] * 0.18
        out.append(k + h)
    return out


def stem_synergy_lift_beat(bpm=118, bars=8):
    """Drunk Love–style Synergy lift (~118 BPM) — harder kick, driving hats."""
    n = int(bars * 4 * (60 / bpm) * SR)
    out = []
    beat_len = int(SR * 60 / bpm)
    for i in range(n):
        k = kick(i, bpm) * 1.15
        h = hat(i, bpm) * 1.2
        pos = i % beat_len
        if pos == beat_len // 4 or pos == (3 * beat_len) // 4:
            h += noise(1, i + 11)[0] * 0.22
        if pos == beat_len // 2:
            k += kick(i, bpm) * 0.35
        out.append(k + h)
    return out


def stem_synergy_lift_pad(bpm=118, bars=8):
    """Aggressive bright pad for 118 BPM lift."""
    n = int(bars * 4 * (60 / bpm) * SR)
    notes = [59, 62, 64, 67]
    beat_len = int(SR * 60 / bpm)
    out = []
    for i in range(n):
        t = i / SR
        bar = (i // (beat_len * 4)) % len(notes)
        root = notes[bar]
        freqs = [440 * (2 ** ((root + iv - 69) / 12)) for iv in (0, 4, 7)]
        pad = sum(sine(f, t) for f in freqs) / len(freqs)
        pad *= 0.18 + 0.11 * sine(0.55, t)
        out.append(pad)
    return lpf(out, 12500)


def stem_synergy_pad(bpm=98, bars=8):
    """Brighter pad for Synergy peak."""
    n = int(bars * 4 * (60 / bpm) * SR)
    notes = [57, 60, 62, 65]
    beat_len = int(SR * 60 / bpm)
    out = []
    for i in range(n):
        t = i / SR
        bar = (i // (beat_len * 4)) % len(notes)
        root = notes[bar]
        freqs = [440 * (2 ** ((root + iv - 69) / 12)) for iv in (0, 4, 7)]
        pad = sum(sine(f, t) for f in freqs) / len(freqs)
        pad *= 0.16 + 0.09 * sine(0.35, t)
        out.append(pad)
    return lpf(out, 12000)


def stem_lofi_pad(bpm=82, bars=8):
    """Warm chord pad — separate stem for house layer."""
    n = int(bars * 4 * (60 / bpm) * SR)
    notes = [55, 58, 60, 63]
    beat_len = int(SR * 60 / bpm)
    out = []
    for i in range(n):
        t = i / SR
        bar = (i // (beat_len * 4)) % len(notes)
        root = notes[bar]
        freqs = [440 * (2 ** ((root + iv - 69) / 12)) for iv in (0, 3, 7)]
        pad = sum(sine(f * (1 + 0.0015 * sine(0.4, t)), t) for f in freqs) / len(freqs)
        pad *= 0.14 + 0.07 * sine(0.2, t)
        out.append(pad)
    return lpf(out, 11000)


def main():
    stems = {
        "jet-engine.wav": stem_jet_engine(),
        "radio-chatter.wav": stem_radio_chatter(),
        "cabin-noise.wav": stem_cabin_noise(),
        "lofi-beat.wav": stem_lofi_beat(),
        "lofi-pad.wav": stem_lofi_pad(),
        "synergy-beat.wav": stem_synergy_beat(),
        "synergy-pad.wav": stem_synergy_pad(),
        "synergy-lift-beat.wav": stem_synergy_lift_beat(),
        "synergy-lift-pad.wav": stem_synergy_lift_pad(),
    }
    for name, samples in stems.items():
        path = STEM_DIR / name
        write_wav(path, samples)
        print("stem", path, f"{len(samples) / SR:.2f}s")


if __name__ == "__main__":
    main()
