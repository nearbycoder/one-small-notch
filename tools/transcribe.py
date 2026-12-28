"""Check spoken lines against the script: transcribe.py AUDIO SCRIPT [MODEL]

Whisper runs on this machine. Prints every script line whose words the
recording doesn't contain, in order, so a mumbled take shows up by name.
"""
import difflib, re, subprocess, sys
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

audio, script = sys.argv[1], Path(sys.argv[2]).read_text().strip().splitlines()
model = WhisperModel(sys.argv[3] if len(sys.argv) > 3 else "small.en", device="cpu", compute_type="int8", cpu_threads=4)
pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", audio, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
text = " ".join(s.text for s in model.transcribe(pcm, beam_size=5, condition_on_previous_text=False)[0])
words = lambda t: re.sub(r"[^a-z0-9' ]", " ", t.lower().replace("’", "'")).split()
heard, want, line_of = words(text), [], []
for n, line in enumerate(script):
    for w in words(line):
        want.append(w)
        line_of.append(n)
bad = {}
for op, a, b, c, d in difflib.SequenceMatcher(None, want, heard, autojunk=False).get_opcodes():
    if op != "equal":
        bad.setdefault(line_of[min(a, len(want) - 1)], []).append((" ".join(want[a:b]), " ".join(heard[c:d])))
for n, diffs in bad.items():
    print(f"{script[n]}\n    " + "; ".join(f"'{a}' heard as '{b}'" for a, b in diffs))
print(f"{audio}: {len(script)} lines, {len(script) - len(bad)} word for word")
