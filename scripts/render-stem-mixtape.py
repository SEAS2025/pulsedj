#!/usr/bin/env python3
"""Render 30-minute original stem mixtape (PulseDJ synth only — no YouTube samples)."""

import math
import struct
import subprocess
import wave
from pathlib import Path

SR = 44100
DURATION = 30 * 60
CHUNK_SEC = 30
ROOT = Path(__file__).resolve().parent.parent / "public" / "audio"
STEMS = ROOT / "stems"
OUT_WAV = ROOT / "mixes" / "ceokny9-stem-mixtape-30m.wav"
OUT_MP3 = ROOT / "mixes" / "ceokny9-stem-mixtape-30m.mp3"


def read_wav_mono(path: Path):
    with wave.open(str(path), "r") as w:
        if w.getframerate() != SR or w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise SystemExit(f"Unexpected WAV format: {path}")
        raw = w.readframes(w.getnframes())
    return [struct.unpack("<h", raw[i : i + 2])[0] / 32767.0 for i in range(0, len(raw), 2)]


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


def lerp(a, b, u):
    return a + (b - a) * u


def envelope(t):
    """Boarding → lo-fi house → ATC/jet → Synergy cardio ramp (~98 BPM) at the end."""
    beat_lofi = 0.38 + 0.18 * math.sin(2 * math.pi * t / 420)
    if t < 90:
        beat_lofi *= smoothstep(0, 90, t, 0, 1)
    if t >= 1200:
        beat_lofi *= smoothstep(1200, 1380, t, 1, 0)

    beat_syn = 0.0
    if 1200 <= t < 1380:
        beat_syn = smoothstep(1200, 1380, t, 0, 0.55)
    elif 1380 <= t < 1680:
        beat_syn = 0.55 + 0.35 * smoothstep(1380, 1620, t, 0, 1)
    elif 1680 <= t < 1740:
        syn_lvl = 0.92 + 0.06 * math.sin(2 * math.pi * t / 60)
        beat_syn = syn_lvl * smoothstep(1680, 1740, t, 1, 0)
    elif t >= 1740:
        beat_syn = 0.0

    beat_lift = 0.0
    if 1680 <= t < 1740:
        beat_lift = smoothstep(1680, 1740, t, 0, 0.78)
    elif 1740 <= t < 1790:
        beat_lift = 0.78 + 0.2 * smoothstep(1740, 1770, t, 0, 1)
    elif t >= 1790:
        beat_lift = 0.98

    cabin = 0.48 + 0.08 * math.sin(2 * math.pi * t / 300)
    if t < 60:
        cabin = smoothstep(0, 60, t, 0, cabin)
    if t >= 1380:
        cabin *= smoothstep(1380, 1560, t, 1, 0.35)

    radio = 0.0
    if 420 <= t < 900:
        radio = smoothstep(420, 540, t, 0, 0.55)
    elif 900 <= t < 1080:
        radio = 0.55 + 0.12 * math.sin(2 * math.pi * t / 95)
    elif 1080 <= t < 1260:
        radio = smoothstep(1080, 1260, t, 0.55, 0.35)
    if t >= 1500:
        radio *= smoothstep(1500, 1620, t, 1, 0.08)

    jet = 0.0
    if 840 <= t < 1080:
        jet = smoothstep(840, 1020, t, 0, 0.75)
    elif 1080 <= t < 1380:
        jet = 0.75 + 0.15 * math.sin(2 * math.pi * t / 180)
    elif 1380 <= t < 1680:
        jet = smoothstep(1380, 1680, t, 0.5, 0.72)
    elif 1680 <= t < 1740:
        jet = 0.72 + 0.12 * smoothstep(1680, 1740, t, 0, 1)
    elif t >= 1740:
        jet = 0.84 + 0.12 * math.sin(2 * math.pi * t / 38)

    pad_lofi = 0.0
    if 600 <= t < 780:
        pad_lofi = smoothstep(600, 780, t, 0, 0.28)
    elif 780 <= t < 1200:
        pad_lofi = 0.28
    elif 1200 <= t < 1320:
        pad_lofi = smoothstep(1200, 1320, t, 0.28, 0)

    pad_syn = 0.0
    if 1320 <= t < 1500:
        pad_syn = smoothstep(1320, 1500, t, 0, 0.32)
    elif 1500 <= t < 1710:
        pad_syn = 0.32 + 0.22 * smoothstep(1500, 1680, t, 0, 1)
    elif 1710 <= t < 1740:
        pad_syn = 0.54 * smoothstep(1710, 1740, t, 1, 0)

    pad_lift = 0.0
    if 1710 <= t < 1740:
        pad_lift = smoothstep(1710, 1740, t, 0, 0.38)
    elif 1740 <= t < 1790:
        pad_lift = 0.38 + 0.28 * smoothstep(1740, 1770, t, 0, 1)
    elif t >= 1790:
        pad_lift = 0.66

    fade = 1.0
    if t >= 1790:
        fade = smoothstep(1790, 1800, t, 1, 0)

    return {
        "cabin": max(0, min(1, cabin * fade)),
        "beat_lofi": max(0, min(1, beat_lofi * fade)),
        "beat_syn": max(0, min(1, beat_syn * fade)),
        "beat_lift": max(0, min(1, beat_lift * fade)),
        "radio": max(0, min(1, radio * fade)),
        "jet": max(0, min(1, jet * fade)),
        "pad_lofi": max(0, min(1, pad_lofi * fade)),
        "pad_syn": max(0, min(1, pad_syn * fade)),
        "pad_lift": max(0, min(1, pad_lift * fade)),
    }


def render():
    files = {
        "cabin": STEMS / "cabin-noise.wav",
        "beat_lofi": STEMS / "lofi-beat.wav",
        "beat_syn": STEMS / "synergy-beat.wav",
        "beat_lift": STEMS / "synergy-lift-beat.wav",
        "radio": STEMS / "radio-chatter.wav",
        "jet": STEMS / "jet-engine.wav",
        "pad_lofi": STEMS / "lofi-pad.wav",
        "pad_syn": STEMS / "synergy-pad.wav",
        "pad_lift": STEMS / "synergy-lift-pad.wav",
    }
    for p in files.values():
        if not p.exists():
            raise SystemExit(f"Missing stem: {p}")

    stems = {k: read_wav_mono(p) for k, p in files.items()}
    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)

    total_samples = int(DURATION * SR)
    chunk_samples = CHUNK_SEC * SR

    def sample_at(i):
        t = i / SR
        env = envelope(t)
        return (
            loop_sample(stems["cabin"], i) * env["cabin"]
            + loop_sample(stems["beat_lofi"], i) * env["beat_lofi"]
            + loop_sample(stems["beat_syn"], i) * env["beat_syn"]
            + loop_sample(stems["beat_lift"], i) * env["beat_lift"]
            + loop_sample(stems["radio"], i) * env["radio"]
            + loop_sample(stems["jet"], i) * env["jet"]
            + loop_sample(stems["pad_lofi"], i) * env["pad_lofi"]
            + loop_sample(stems["pad_syn"], i) * env["pad_syn"]
            + loop_sample(stems["pad_lift"], i) * env["pad_lift"]
        )

    peak = 0.001
    for i in range(0, total_samples, chunk_samples * 4):
        for j in range(i, min(i + chunk_samples * 4, total_samples)):
            peak = max(peak, abs(sample_at(j)))
    scale = 0.92 / peak
    print(f"peak={peak:.4f} scale={scale:.4f}")

    global_idx = 0
    with wave.open(str(OUT_WAV), "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        while global_idx < total_samples:
            n = min(chunk_samples, total_samples - global_idx)
            out_frames = bytearray()
            for j in range(n):
                i = global_idx + j
                v = int(max(-32767, min(32767, sample_at(i) * scale * 32767)))
                out_frames += struct.pack("<h", v)
            w.writeframes(out_frames)
            global_idx += n
            print(f"rendered {global_idx / SR / 60:.1f} min", flush=True)

    print("wrote", OUT_WAV)


def to_mp3():
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(OUT_WAV),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "96k",
            str(OUT_MP3),
        ],
        check=True,
        capture_output=True,
    )
    print("wrote", OUT_MP3)


if __name__ == "__main__":
    render()
    to_mp3()
