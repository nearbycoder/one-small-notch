"""Mix and encode the trailer.  python tools/trailer/mix.py FRAMES_DIR OUT_DIR
Needs numpy and ffmpeg. Effects are the very sounds the game asked for while
each shot was being filmed, put back at the same moments."""
import json, os, subprocess, sys
import numpy as np
SR, HERE = 48000, os.path.dirname(os.path.abspath(__file__)); GAME = HERE + '/../../docs/play/audio/'
frames, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
cut, says = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{cut, says}} from '{HERE}/cut.mjs'; console.log(JSON.stringify([cut, says]))"]))
total = sum(c[2] for c in cut); N = int(total * SR); man = json.load(open(GAME + 'sounds.json')); cache = {}
def load(p):
    if p not in cache: cache[p] = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-']), np.float32).reshape(-1, 2).copy()
    return cache[p]
def put(bus, x, at, v=1., pan=0.):
    i = int(at * SR)
    if i >= N or i < 0: return
    x = x[:N - i] * v; bus[i:i + len(x), 0] += x[:, 0] * min(1, 1 - pan); bus[i:i + len(x), 1] += x[:, 1] * min(1, 1 + pan)
def at_rate(x, r):
    if abs(r - 1) < .01: return x
    q = np.arange(0, len(x) - 1, r); return np.stack([np.interp(q, np.arange(len(x)), x[:, k]) for k in (0, 1)], 1).astype(np.float32)
def smooth(e, s):  # one-pole glide at control rate (100 Hz)
    o = np.empty_like(e); y = e[0]
    for i, v in enumerate(e): y += (v - y) * (1 - np.exp(-.01 / s)); o[i] = y
    return o
C = int(total * 100) + 1; loops = {k: np.zeros(C) for k in ('wind', 'trickle', 'stream', 'roar', 'meadow', 'sea')}
fx = np.zeros((N, 2), np.float32); t = 0.
for name, a, secs in cut:
    log = json.load(open(f'{frames}/{name}.json')); f = np.array(log['flows'] or [0.]); wet = name in ('green', 'title')
    for when, k, v, r, p in log['heard']:
        if a <= when < a + secs and os.path.exists(f'{GAME}{k}.mp3'): put(fx, at_rate(load(f'{GAME}{k}.mp3'), r), t + when - a, v * .8, p * .7)
    for i in range(int(secs * 100)):
        j, q = int(t * 100) + i, f[min(len(f) - 1, int((a + i / 100) * 10))]
        if j >= C: break
        loops['wind'][j] = .12 if wet else .5 if name in ('dry', 'spade', 'ready', 'look', 'seabed', 'light') else .22
        loops['meadow'][j] = .7 if wet else 0; loops['trickle'][j] = min(.6, q * .6); loops['stream'][j] = min(.8, q * .06); loops['roar'][j] = min(.9, q / 38)
    t += secs
for k, e in loops.items():
    x = load(f'{GAME}{k}.mp3'); n = int(man[k]['loop'] * SR); x = x[int(.1 * SR):int(.1 * SR) + n]; x = np.tile(x, (N // len(x) + 1, 1))[:N]
    fx += x * np.interp(np.arange(N) / SR, np.arange(C) / 100, smooth(e, .22))[:, None].astype(np.float32)
music = np.zeros((N, 2), np.float32); put(music, load(HERE + '/audio/music.mp3'), 0, .8)
voice = np.zeros((N, 2), np.float32); duck = np.ones(C); cues = []
for i, (at, words) in enumerate(says):
    x = load(f'{HERE}/audio/n{i + 1}.mp3'); put(voice, x, at, 1.25); d = len(x) / SR; cues.append((at, at + d, words)); duck[max(0, int((at - .15) * 100)):int((at + d + .1) * 100)] = .42
g = np.interp(np.arange(N) / SR, np.arange(C) / 100, smooth(duck, .09))[:, None].astype(np.float32)
fade = np.interp(np.arange(N) / SR, [0, .4, total - 1.6, total], [0, 1, 1, 0])[:, None].astype(np.float32)
mix = (music * g + fx * g * .55) * fade + voice
wav = out + '/mix.wav'; p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', wav], stdin=subprocess.PIPE); p.communicate(mix.astype(np.float32).tobytes())
stamp = lambda s: f'{int(s // 60):02d}:{s % 60:06.3f}'
open(out + '/trailer.vtt', 'w').write('WEBVTT\n\n' + '\n\n'.join(f'{stamp(a)} --> {stamp(b + .35)}\n{w}' for a, b, w in cues) + '\n')
open(out + '/trailer.txt', 'w').write('One Small Notch: trailer transcript\n\n' + '\n'.join(w for *_, w in cues) + '\n\n[Sound: dry wind and single plucked strings; a spade in clay; a trickle; the dam goes and the whole band comes in; wheels, buckets and a goat; reeds and birdsong; wind again under the lighthouse.]\n')
if '--sound' not in sys.argv:
    with open(out + '/list.txt', 'w') as l:
        for name, a, secs in cut:
            for i in range(int(round(a * 60)), int(round((a + secs) * 60))): l.write(f"file '{os.path.abspath(frames)}/{name}/{i:05d}.jpg'\nduration 0.0166666667\n")
    for h, crf, rate in ((1080, 25, '6M'), (720, 24, '3M')):
        subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-r', '60', '-f', 'concat', '-safe', '0', '-i', out + '/list.txt', '-i', wav, '-vf', f'scale=-2:{h}:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,fps={60 if h == 1080 else 30}', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-maxrate', rate, '-bufsize', '12M', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', f'{out}/trailer-{h}.mp4'])
print(f'{total:.1f} s')
