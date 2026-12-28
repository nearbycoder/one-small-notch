#!/usr/bin/env python3
"""Turns the raw generated clips into the files the game loads.

usage: python3 tools/audio.py RAW_DIR
Trims silence, sets levels, wraps loops so they join without a seam, finds the
pitch of every instrument note, and writes docs/play/audio plus a manifest.
Nobody mixes by ear here: every number it prints is a measurement."""
import json, subprocess, sys, glob, os
import numpy as np
RAW, OUT, SR = sys.argv[1], 'docs/play/audio', 44100
os.makedirs(OUT, exist_ok=True)
LOOPS = {'roar': -20, 'stream': -24, 'trickle': -26, 'wind': -30, 'meadow': -30, 'wheel': -26, 'rain': -28, 'sea': -24, 'hum': -30}
NOTES = {'i_gtr1': 50, 'i_gtr2': 69, 'i_cello': 50, 'i_flute': 69, 'i_kal': 69}

def load(p):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).copy()
def db(x): return 20 * np.log10(max(1e-9, x))
def rms(x): return float(np.sqrt(np.mean(x * x))) if len(x) else 0
def save(name, x, rate=64):
    x = np.clip(x, -.98, .98)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', f'{OUT}/{name}.mp3'], input=x.astype(np.float32).tobytes(), check=True)
def trim(x, floor=-42):
    n = 256; e = np.array([rms(x[i:i + n]) for i in range(0, len(x) - n, n)]); top = e.max()
    on = np.where(e > top * 10 ** (floor / 20))[0]
    return x[max(0, on[0] * n - 60):min(len(x), (on[-1] + 2) * n)]
def loop(x):
    """Cross-fade the tail into the head, then carry on past the join."""
    x = x[int(.05 * SR):len(x) - int(.05 * SR)]; f = int(.9 * SR); L = len(x) - f
    t = np.linspace(0, 1, f); y = x[:L].copy(); y[:f] = x[:f] * np.sqrt(t) + x[L:] * np.sqrt(1 - t)
    return np.concatenate([y, y[:int(.25 * SR)]]), L
def pitch(x, near):
    f0 = 440 * 2 ** ((near - 69) / 12); a = int(.15 * SR); s = x[a:a + int(.7 * SR)]; s = s * np.hanning(len(s))
    F = np.abs(np.fft.rfft(s, 1 << 18)); fr = np.fft.rfftfreq(1 << 18, 1 / SR); best = (0, 0)
    for f in np.geomspace(60, 1500, 4000):
        v = sum(np.interp(f * k, fr, F) / k ** .5 for k in (1, 2, 3, 4)) - .6 * sum(np.interp(f * (k + .5), fr, F) for k in (0, 1, 2))
        if v > best[0]: best = (v, f)
    c = best[1]; w = np.linspace(c * .985, c * 1.015, 400); p = [np.interp(q, fr, F) + np.interp(2 * q, fr, F) for q in w]
    return float(w[int(np.argmax(p))])
man = {}
for d in sorted(glob.glob(RAW + '/*/')):
    name = os.path.basename(d[:-1]); fs = sorted(glob.glob(d + '*.mp3'))
    if not fs: continue
    x = load(fs[-1]); raw = len(x) / SR
    x -= x.mean()
    if name in LOOPS:
        y, L = loop(x); y *= 10 ** ((LOOPS[name] - db(rms(y))) / 20); y = np.tanh(y * 1.0)
        save(name, y); man[name] = {'loop': round(L / SR, 5)}
        seam = abs(rms(y[L - 2000:L]) - rms(y[:2000])) / rms(y); print(f'{name:8} loop {L / SR:.2f}s rms {db(rms(y)):.1f} peak {db(abs(y).max()):.1f} seam {seam:.2f}')
        continue
    x = trim(x); k = .8 / abs(x).max(); y = x * k; e = min(len(y) // 3, int(.05 * SR)); y[-e:] *= np.linspace(1, 0, e)
    save(name, y, 80 if name.startswith('i_') else 64); man[name] = {}
    note = ''
    if name in NOTES:
        f = pitch(y, NOTES[name]); man[name]['midi'] = round(69 + 12 * float(np.log2(f / 440)), 3); note = f"pitch {f:.1f}Hz midi {man[name]['midi']}"
    on = int(np.argmax(abs(y) > .25)) / SR
    print(f'{name:8} raw {raw:.2f}s kept {len(y) / SR:.2f}s rms {db(rms(y)):.1f} loud at {on:.3f}s {note}')
json.dump(man, open(OUT + '/sounds.json', 'w'), indent=0)
print('total', sum(os.path.getsize(f) for f in glob.glob(OUT + '/*.mp3')) // 1024, 'KB')
