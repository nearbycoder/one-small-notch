// Sound follows the water. The band is a handful of recorded single notes
// played live from the score below: one dry string to begin with, and another
// player joins each time the flood gets further down the hill.
const LOOPS = ['wind', 'trickle', 'stream', 'roar', 'meadow', 'wheel', 'rain', 'sea', 'hum']
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
// ---- The score. Twelve quavers to the bar, four gentle beats. ----
const STEP = .292
// Each reach has its own eight bars of harmony, as chord tones from low to high.
const HARMONY = [
  [[50, 57, 62, 66, 69], [50, 57, 62, 64, 69], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67], [50, 57, 62, 66, 69], [45, 57, 61, 64, 69], [43, 55, 59, 62, 67], [50, 57, 62, 66, 69]],
  [[43, 55, 59, 62, 67], [50, 57, 62, 66, 69], [52, 55, 59, 64, 67], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67], [47, 54, 59, 62, 66], [48, 55, 60, 64, 67], [50, 57, 62, 66, 69]],
  [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [41, 53, 57, 60, 65], [48, 55, 60, 64, 67], [50, 57, 62, 65, 69], [43, 55, 58, 62, 67], [46, 53, 58, 62, 65], [45, 57, 61, 64, 69]],
  [[52, 59, 64, 67, 71], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67], [50, 57, 62, 66, 69], [52, 59, 64, 67, 71], [47, 54, 59, 62, 66], [48, 55, 60, 64, 67], [50, 57, 62, 64, 69]],
]
// Melodies: [quaver, note, length] over the same eight bars.
const TUNE = [
  [[0, 69, 5], [6, 74, 3], [9, 73, 3], [12, 69, 8], [21, 66, 3], [24, 67, 5], [30, 72, 3], [33, 71, 3], [36, 67, 9], [48, 69, 3], [51, 71, 3], [54, 74, 6], [60, 76, 5], [66, 73, 3], [69, 69, 3], [72, 71, 5], [78, 67, 3], [81, 64, 3], [84, 66, 11]],
  [[0, 74, 3], [3, 71, 3], [6, 67, 6], [12, 69, 3], [15, 74, 6], [21, 73, 3], [24, 71, 5], [30, 67, 3], [33, 71, 3], [36, 72, 9], [48, 74, 3], [51, 76, 3], [54, 79, 6], [60, 78, 5], [66, 74, 3], [69, 71, 3], [72, 72, 5], [78, 76, 6], [84, 74, 11]],
  [[0, 74, 9], [9, 76, 3], [12, 77, 8], [21, 74, 3], [24, 72, 9], [36, 67, 6], [42, 72, 6], [48, 69, 9], [57, 74, 3], [60, 74, 6], [66, 70, 6], [72, 69, 5], [78, 65, 6], [84, 64, 11]],
  [[0, 71, 11], [15, 67, 3], [18, 72, 6], [24, 71, 8], [33, 67, 3], [36, 69, 10], [48, 76, 9], [57, 74, 3], [60, 71, 10], [72, 67, 6], [78, 72, 6], [84, 69, 11]],
]
const ARP = [[0, 2, 3, 4, 3, 2, 1, 2, 3, 4, 3, 2], [0, 3, 2, 4, 2, 3, 1, 3, 2, 4, 2, 3], [0, 2, 4, 3, 2, 4, 1, 2, 4, 3, 2, 3]]
// The rising notes of a chain: a pentatonic ladder that never sounds wrong.
const LADDER = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98]

export class Audio {
  constructor(prefs) { this.p = prefs; this.buf = {}; this.loop = {}; this.on = false; this.depth = 0; this.want = 0; this.reach = 0; this.voice = null; this.spoken = new Map(); this.minor = 0 }
  /** Call from a real gesture. Safe to call again after an interruption. */
  async wake() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => {}); return }
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return
    const c = this.c = new C({latencyHint: 'interactive'})
    c.resume().catch(() => {})
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g }
    const lid = c.createDynamicsCompressor(); lid.threshold.value = -9; lid.knee.value = 8; lid.ratio.value = 8; lid.attack.value = .004; lid.release.value = .18
    this.master = gain(1, lid); lid.connect(c.destination); this.tap = lid
    this.bus = {music: gain(0, this.master), effects: gain(0, this.master), voice: gain(0, this.master)}
    // One stone room for the band, one brass pipe for Hob.
    const room = c.createConvolver(), n = c.sampleRate * 2.2 | 0, ir = c.createBuffer(2, n, c.sampleRate)
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.5 - .4 * t); d[i] = lp * (1 - t) ** 3.2 * (i < 700 ? i / 700 : 1) } }
    room.buffer = ir; this.room = gain(.30, room); room.connect(this.bus.music)
    this.band = gain(.95, this.bus.music); this.band.connect(this.room)
    const hp = c.createBiquadFilter(), pk = c.createBiquadFilter(), lp = c.createBiquadFilter(), echo = c.createDelay(.2), fb = gain(.24, echo)
    hp.type = 'highpass'; hp.frequency.value = 210; pk.type = 'peaking'; pk.frequency.value = 900; pk.gain.value = 6; pk.Q.value = 1.1; lp.type = 'lowpass'; lp.frequency.value = 4200
    echo.delayTime.value = .023; hp.connect(pk); pk.connect(lp); lp.connect(this.bus.voice); lp.connect(echo); echo.connect(fb); gain(.32, this.bus.voice); const wet = gain(.30, this.bus.voice); echo.connect(wet)
    this.pipe = hp
    this.levels()
    const man = this.man = await (await fetch('audio/sounds.json')).json()
    await Promise.all(Object.keys(man).map(async k => { try { this.buf[k] = await c.decodeAudioData(await (await fetch('audio/' + k + '.mp3')).arrayBuffer()) } catch { /* one missing sound shouldn't stop the game */ } }))
    for (const k of LOOPS) {
      if (!this.buf[k]) continue
      const s = c.createBufferSource(), g = gain(0, this.bus.effects); s.buffer = this.buf[k]; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + man[k].loop; s.connect(g); s.start(0, .1 + Math.random() * 2); this.loop[k] = {s, g, v: 0}
    }
    this.next = c.currentTime + .4; this.beat = 0; this.on = true
  }
  levels() { if (!this.c) return; const t = this.c.currentTime, p = this.p; for (const k in this.bus) this.bus[k].gain.setTargetAtTime(p.mute ? 0 : p[k] ** 1.6 * (k === 'music' ? .8 : 1), t, .05) }
  play(k, v = 1, rate = 1, pan = 0, when = 0) {
    if (!this.on || !this.buf[k]) return
    const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[k]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g)
    if (pan && c.createStereoPanner) { const q = c.createStereoPanner(); q.pan.value = clamp(pan, -1, 1) * .7; g.connect(q); q.connect(this.bus.effects) } else g.connect(this.bus.effects)
    s.start(when || c.currentTime); return s
  }
  note(inst, midi, v, at, len = 0) {
    const names = inst === 'gtr' ? ['i_gtr1', 'i_gtr2'] : ['i_' + inst]; let k = names[0]
    for (const q of names) if (this.man[q] && Math.abs(this.man[q].midi - midi) < Math.abs(this.man[k].midi - midi)) k = q
    if (!this.buf[k]) return
    const c = this.c, s = c.createBufferSource(), g = c.createGain(), base = this.man[k].midi; s.buffer = this.buf[k]; if (base) s.playbackRate.value = 2 ** ((midi - base) / 12)
    if (len) { const rise = inst === 'cello' ? .35 : .09; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + rise); g.gain.setValueAtTime(v, at + Math.max(rise, len - .25)); g.gain.linearRampToValueAtTime(0, at + len + .15) } else g.gain.value = v
    s.connect(g); g.connect(this.band); s.start(at, inst === 'cello' ? .4 : 0); if (len) s.stop(at + len + .2)
  }
  /** One more link in the chain: the next rung of the ladder. */
  link(n) {
    if (!this.on) return
    const t = this.c.currentTime, k = LADDER[Math.min(LADDER.length - 1, (n - 1) % 24 < LADDER.length ? (n - 1) % 24 : LADDER.length - 1)] + (this.reach === 2 && [66, 78, 90].includes(LADDER[(n - 1) % 16]) ? -1 : 0)
    this.note('kal', k, .55, t); this.note('gtr', k - 12, .30, t + .012); if (n % 5 === 0) this.note('kal', k + 7, .30, t + .07)
  }
  fanfare() { if (!this.on) return; const t = this.c.currentTime + .05; [62, 66, 69, 74, 78].forEach((m, i) => { this.note('gtr', m, .5, t + i * .085); this.note('kal', m + 12, .28, t + i * .085 + .02) }); this.note('cello', 50, .32, t, 2.2); this.play('i_boom', .5) }
  sting() { if (!this.on) return; const t = this.c.currentTime + .02; [69, 74].forEach((m, i) => this.note('kal', m, .4, t + i * .07)) }
  /** Lay down the next few quavers. `depth` 0..1 is how many players are in. */
  band_() {
    const c = this.c; if (c.currentTime - this.next > 1) this.next = c.currentTime + .1
    while (this.next < c.currentTime + .22) {
      const q = this.beat % 96, bar = q / 12 | 0, s = q % 12, r = this.reach, ch = HARMONY[r][bar], d = this.depth, t = this.next + (s % 3 ? .012 : 0) + Math.random() * .008, pass = this.beat / 96 | 0, hum = .85 + Math.random() * .3
      // The dry string: always there, never in a hurry.
      if (s === 0 && (bar % 2 === 0 || d > .15)) this.note('gtr', ch[bar % 4 === 0 ? 2 : 3] , .34 * hum, t)
      if (s === 7 && bar % 4 === 1) this.note('gtr', ch[4], .24 * hum, t)
      if (d > .12) { const a = ARP[(bar + pass) % 3][s], on = d > .4 || s % 2 === 0; if (on) this.note('gtr', ch[a], (.13 + .15 * Math.min(1, d * 1.6) + (s % 3 === 0 ? .06 : 0)) * hum, t) }
      if (d > .25 && s === 0) this.note('cello', ch[0], .10 + .15 * d, t, 12 * STEP * .97)
      if (d > .55 && s === 6) this.note('cello', ch[1], .05 + .11 * d, t, 6 * STEP)
      if (d > .35) { const v = clamp((d - .35) * 2.2); if (s === 0 || s === 6 || s === 10 && bar & 1) this.hit('i_boom', .26 * v * (s ? .7 : 1), t); if (s === 3 || s === 9 || s === 8 && bar % 4 === 3) this.hit('i_clay', .30 * v, t) }
      if (d > .5) this.hit('i_shake', (.04 + .08 * (s % 3 === 2)) * clamp((d - .5) * 3) * hum, t)
      if (d > .45 && s % 3 === 0 && (bar + s / 3) % 3 !== 1) this.note('kal', ch[2 + (s / 3 + bar) % 3] + 12, .12 * clamp((d - .45) * 3) * hum, t)
      if (d > .62 || d > .3 && pass % 3 === 2) for (const [a, m, l] of TUNE[r]) if (a === q) { this.note('flute', m, .10 + .12 * d, t, l * STEP); if (d > .85) this.note('cello', m - 12, .13, t, l * STEP) }
      this.beat++; this.next += STEP
    }
  }
  hit(k, v, at) { const c = this.c; if (!this.buf[k]) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[k]; g.gain.value = v; s.connect(g); g.connect(this.band); s.start(at) }
  /** m: {out, flow, green, wheel, rain, hum, sea, far, links}. Called every frame. */
  update(dt, m) {
    if (!this.on || this.c.state !== 'running') return
    this.want = Math.max(m.score ?? 0, clamp(m.far * .55 + m.links * .035 + m.green * .35))
    this.depth += (this.want - this.depth) * (1 - Math.exp(-dt * (this.want > this.depth ? .9 : .12)))
    const set = {wind: .55 * (1 - clamp(m.green * 1.6)) + .08, meadow: clamp(m.green * 1.9) * .8, trickle: clamp(m.flow * .5) * (1 - clamp(m.flow * .05)) * .8 + clamp(m.out * .6) * .3, stream: clamp(m.flow * .055) * .9, roar: clamp(m.out / 26) ** .8 * 1.25, wheel: clamp(m.wheel / 5) * .8, rain: m.rain ? 1 : 0, sea: m.sea, hum: m.hum ? .9 : 0}
    const duck = this.voice ? .55 : 1
    for (const k in set) { const l = this.loop[k]; if (!l) continue; l.v += (set[k] * duck - l.v) * (1 - Math.exp(-dt * (k === 'hum' ? 9 : 4))); l.g.gain.value = l.v; if (k === 'roar') l.s.playbackRate.value = .86 + clamp(m.out / 40) * .3; if (k === 'wheel') l.s.playbackRate.value = .7 + clamp(m.wheel / 8) * .6 }
    this.band.gain.setTargetAtTime(this.voice ? .5 : .95, this.c.currentTime, .2)
    this.band_()
  }
  async fetchLine(id) { if (!this.spoken.has(id)) this.spoken.set(id, fetch('audio/voice/' + id + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer() }).then(b => this.c.decodeAudioData(b)).catch(() => null)); return this.spoken.get(id) }
  /** Speak a line. Resolves to its length in seconds, or 0 if it can't be heard. */
  async say(id, who) {
    if (!this.on || this.p.mute || this.p.voice < .01) return 0
    const b = await Promise.race([this.fetchLine(id), new Promise(r => setTimeout(r, 1500))]); if (!b) return 0
    this.hush(); const s = this.c.createBufferSource(); s.buffer = b; s.connect(who === 'H' ? this.pipe : this.bus.voice); if (who === 'G') s.connect(this.room); s.start(); this.voice = s; s.onended = () => { if (this.voice === s) this.voice = null }
    return b.duration
  }
  hush() { try { this.voice?.stop() } catch { /* already over */ } this.voice = null }
  sleep() { this.c?.suspend().catch(() => {}) }
}
