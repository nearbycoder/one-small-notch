"""Compare the same scenes drawn by two graphics drivers.

  DRIVER=vulkan node tools/trailer/film.mjs A --still dry look green
  DRIVER=gl     node tools/trailer/film.mjs B --still dry look green
  python tests/drivers.py A B

Both films step the same rules with the same dice, so frames should match but
for rounding. Prints how far apart they are, and the worst 32-pixel block.
"""
import subprocess, sys
from pathlib import Path
import numpy as np

a, b = map(Path, sys.argv[1:3])
W, H = 960, 540


def read(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(H, W, 3).astype(np.float32)


bad = 0
for p in sorted(a.glob("*/*.jpg")):
    q = b / p.relative_to(a)
    if not q.exists():
        continue
    x, y = read(p), read(q)
    d = np.abs(x - y).mean(2)
    blocks = d[: H // 32 * 32].reshape(H // 32, 32, W // 32, 32).mean((1, 3))
    # Rows that differ from their neighbours far more in one picture are stripes.
    rows = np.abs(np.abs(np.diff(x.mean((1, 2)))) - np.abs(np.diff(y.mean((1, 2))))).max()
    at = np.unravel_index(blocks.argmax(), blocks.shape)
    wrong = blocks.max() > 16 or rows > 3
    bad += wrong
    print(f"{'LOOK' if wrong else 'ok  '} {p.relative_to(a)}  mean {d.mean():.2f}  worst block {blocks.max():.1f} at {at[1] * 32},{at[0] * 32}  rows {rows:.2f}")
print("drivers:", f"{bad} to look at" if bad else "all alike")
sys.exit(bool(bad))
