"""Turn raw takes into the game's voice files, and build check reels.

  voices.py RAW_DIR OUT_DIR REEL_DIR

RAW_DIR/<line id>/*.mp3 holds takes; the newest one is used. Each is trimmed,
levelled to the same speech loudness and written as mono mp3. Reels are the
finished files end to end, for transcribing the lot in a few passes.
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np

RATE = 44100
raw, out, reels = (Path(p) for p in sys.argv[1:4])
out.mkdir(parents=True, exist_ok=True)
reels.mkdir(parents=True, exist_ok=True)


def read(path):
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.float32).astype(np.float64)


def write(path, x, rate="80k"):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-codec:a", "libmp3lame", "-b:a", rate, str(path)], input=x.astype(np.float32).tobytes(), check=True)


def frames(x, n=882):
    k = len(x) // n
    return np.sqrt((x[: k * n].reshape(k, n) ** 2).mean(1) + 1e-12)


lines = json.loads(subprocess.run(["node", "--input-type=module", "-e", "import {script} from './docs/play/js/story.js';console.log(JSON.stringify(script()))"], capture_output=True, check=True, text=True).stdout)
rows, reel, order = [], {}, {}
for line in lines:
    takes = sorted((raw / line["id"]).glob("*.mp3"), key=lambda p: p.stat().st_mtime)
    if not takes:
        rows.append((line["id"], "MISSING"))
        continue
    x = read(takes[-1])
    x -= x.mean()
    e = frames(x)
    loud = np.nonzero(e > e.max() * 0.025)[0]
    a, b = max(0, loud[0] * 882 - 1764), min(len(x), (loud[-1] + 1) * 882 + 5292)
    x = x[a:b]
    e = frames(x)
    speech = np.sqrt((e[e > e.max() * 0.1] ** 2).mean())
    x *= 0.115 / speech
    # A soft knee keeps shouts from clipping.
    x = np.where(np.abs(x) > 0.6, np.sign(x) * (0.6 + np.tanh((np.abs(x) - 0.6) / 0.35) * 0.35), x)
    x[:220] *= np.linspace(0, 1, 220)
    x[-2205:] *= np.linspace(1, 0, 2205)
    write(out / f"{line['id']}.mp3", x)
    rows.append((line["id"], round(len(x) / RATE, 2), round(20 * np.log10(np.abs(x).max()), 1), round(20 * np.log10(np.sqrt((x**2).mean())), 1), round(len(line["text"]) / (len(x) / RATE), 1)))
    reel.setdefault(line["who"], []).append(np.concatenate([x, np.zeros(int(RATE * 0.8))]))
    order.setdefault(line["who"], []).append(line)
for who, parts in reel.items():
    write(reels / f"{who}.mp3", np.concatenate(parts), "64k")
    (reels / f"{who}.txt").write_text("\n".join(l["text"] for l in order[who]))
done = [r for r in rows if len(r) > 2]
print(len(done), "lines,", round(sum(r[1] for r in done)), "seconds; missing:", [r[0] for r in rows if len(r) == 2])
print("peak", min(r[2] for r in done), "to", max(r[2] for r in done), "dB; rms", min(r[3] for r in done), "to", max(r[3] for r in done))
print("odd pace:", [r for r in done if r[4] < 7 or r[4] > 22])
