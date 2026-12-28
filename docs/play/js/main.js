// Boots the game and keeps the clock. The rules are all in game.wasm; this
// passes the player's hand in and spreads the news that comes back.
import {Sim} from './sim.js'
import {constants as C, tasks} from './layout.js'
import {View} from './view/world.js'
import {UI, $} from './ui.js'
import {Input} from './input.js'
import {Audio} from './audio.js'
import {prefs, store, pack, unpack} from './save.js'
import {ASK, DONE, ORDER, EACH, ASIDE, LAST, REACH, FINDS} from './story.js'
import {trials} from './trials.js'
import {num, time} from './num.js'
const DT = 1 / 60, wait = s => new Promise(r => setTimeout(r, s * 1000)), clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const LINKS = new Set([C.SAY_BASIN, C.SAY_SPILL, C.SAY_WHEEL, C.SAY_OPEN, C.SAY_TIP, C.SAY_BURST, C.SAY_SPROUT, C.SAY_GOAT, C.SAY_BREAK, C.SAY_FIND, C.SAY_FISH, C.SAY_LIFT])

class App {
  constructor() {
    this.hand = {x: 66, y: 56, down: false, live: false, tool: 0}; this.need = tasks; this.trials = trials; this.trial = 99
    this.playing = false; this.held = true; this.acc = 0; this.seen = 0; this.chain = 0; this.queue = []; this.speaking = 0; this.saved = 0; this.still = 0; this.slow = []; this.speed = 1; this.log = []; this.scale = 1
  }
  async boot() {
    prefs.load(); $('loading').querySelector('i').style.setProperty('--p', '20%')
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser can\'t draw the valley: it needs WebGL 2.')
    this.audio = new Audio(prefs.all)
    this.sim = await Sim.load('game.wasm')
    this.sim.fresh(Date.now() & 0xffffff)
    $('loading').querySelector('i').style.setProperty('--p', '50%')
    let away = 0, old = false
    for (const k of ['save', 'older']) { if (old) break; try { const b = await store.get(k); if (b) { const when = await unpack(this.sim, b); away = (Date.now() - when) / 1000; old = true } } catch (e) { console.warn(e.message); this.sim.fresh(Date.now() & 0xffffff) } }
    const coarse = matchMedia('(pointer:coarse)').matches
    this.autoTier = coarse ? 'medium' : 'high'
    this.view = await View.make($('view'), prefs.all.tier === 'auto' ? this.autoTier : prefs.all.tier, this.sim)
    $('loading').querySelector('i').style.setProperty('--p', '96%')
    this.view.cam.reduced = prefs.all.still; this.view.cam.auto = prefs.all.follow
    this.input = new Input(this, $('view'))
    this.ui = new UI(this)
    this.seen = this.sim.w.serial
    this.size(); addEventListener('resize', () => this.size())
    this.view.cam.home(this.sim.w.book.reach, true); this.view.cam.vista(0, true); this.view.cam.mood = 'title'
    if (this.sim.w.book.won) this.view.lit = true
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.hid = Date.now(); this.input.release(); this.save(); this.audio.sleep() } else { this.last = 0; if (this.playing) this.audio.wake(); const s = (Date.now() - (this.hid || Date.now())) / 1000; if (s > 45 && this.playing) this.returned(s) } })
    addEventListener('pagehide', () => this.save())
    this.title(old, away)
    this.last = 0; this.frame = t => { if (this.manual) return; requestAnimationFrame(this.frame); this.tick(t) }; requestAnimationFrame(this.frame)
    $('loading').classList.add('off'); setTimeout(() => $('loading').remove(), 700)
  }
  size() { const c = this.view.cam, m = c.mood; this.view.stage.size(innerWidth, innerHeight); if (m === 'title' || m === 'vista') { c.vista(c.look, true); c.mood = m } else c.home(this.sim.w.book.reach, false) }
  setTier(t) { const n = t === 'auto' ? this.autoTier : t; if (n !== this.view.stage.tierName) this.view.use(n) }
  gesture() { if (this.playing || !this.held) this.audio.wake() }
  // ---- Title ----
  title(old, away) {
    const box = $('titlebtns'), add = (t, f, cls = '') => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = t; b.onclick = () => { this.audio.wake(); f() }; box.append(b); return b }
    const go = add(old ? 'Carry on' : 'Pick up the spade', () => this.start(old ? away : 0), 'main')
    add('Settings', () => this.ui.settings()); add('Credits', () => this.ui.credits())
    $('titlehint').textContent = old ? '' : 'Drag across the dam'
    this.away = old ? away : 0; go.focus({preventScroll: true})
  }
  start(away) {
    if (this.playing) return
    this.playing = true; this.held = false; $('title').classList.add('off'); $('hud').hidden = false; this.view.cam.mood = 'vista'; this.view.cam.look = .01; this.audio.wake(); $('view').focus({preventScroll: true})
    if (away > 60) this.returned(away)
    else if (this.sim.w.book.floods === 0) this.first = true
    this.ask(1.2)
  }
  returned(s) { const v = this.sim.call('return', s); if (v > 1) { this.ui.card('While you were gone', `<p>The Nodding Spade kept at it for ${time(Math.min(s, this.sim.w.stats.hours * 3600))}.</p><p><b style="font:400 34px Federo;color:#0b6468">+${num(v)} marks</b></p>`, [['Good', () => this.ui.close(), 'main']]); this.aside('back') } }
  // ---- What the player can do ----
  act(name, ...a) { const r = this.sim.call(name, ...a); this.save(); return r }
  kindAt(p) { return this.sim.w.land.kind[Math.round(clamp(p.y, 0, 207)) * 128 + Math.round(clamp(p.x, 0, 127))] }
  get ending() { const b = this.sim.w.book; return this.sim.w.mode === 0 && !b.won && b.task[3] >= EACH && b.reach === 0 }
  /** The twelve trial valleys lend everybody the same spade and barrow. */
  knows(id) { return this.sim.w.book.rank[id] > 0 || this.sim.w.mode === 3 && this.trial < 12 }
  pegs() { const b = this.sim.w.book; return (b.rank[C.WHEEL] || b.rank[C.GATE]) && !(this.sim.w.mode === 3 && this.trial < 12) }
  diggable(p) {
    const w = this.sim.w, k = this.kindAt(p); if (w.mode === 2) return false
    if (this.hand.tool === 2) return false
    if (this.hand.tool === 1) return k !== C.STONE && k !== C.BANK && this.knows(C.BARROW)
    if (k === C.EARTH || k === C.BERM) return true
    if (k === C.BANK) return this.ending || w.mode === 1
    if (k === C.CLAY && this.knows(C.DITCH)) return true
    // A finger is wider than a spade: near the dam counts as on it.
    const x = Math.round(p.x), y = Math.round(p.y); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (w.land.kind[clamp(y + j, 0, 207) * 128 + clamp(x + i, 0, 127)] === C.EARTH) return true
    return this.touchable(p) != null && w.rigs[this.touchable(p)].kind === 4
  }
  /** Close enough to a dam that a drag means the spade, not the view. */
  nearDam(p) { const w = this.sim.w; if (w.mode === 1 || this.ending) return p.y < 44; if (!w.book.floods && w.mode === 0) return true; for (let i = 0; i < 4; i++) { const s = w.springs[i]; if (s.pool > 23) continue; const q = w.land.pools[s.pool]; if (Math.abs(p.x - q.x) > q.rx + 8) continue; const y = this.sim.call('crest', i, p.x); if (y > 0 && p.y > Math.min(y - 13, q.y - q.ry - 5) && p.y < y + 9) return true } return false }
  onDam(p) { const k = this.kindAt(p); return k === C.EARTH || k === C.BANK && (this.ending || this.sim.w.mode === 1) }
  touchable(p) { const w = this.sim.w; let best = null, low = this.hand.tool === 2 ? 40 : 16; if (w.mode === 1 || w.mode === 3) return null; for (let i = 0; i < w.land.lip_count; i++) { const l = w.land.lips[i], k = w.rigs[i].kind; if (!k && this.hand.tool !== 2) continue; const d = (l.x - p.x) ** 2 + (l.y - p.y) ** 2; if (d < low) { low = d; best = i } } return best }
  /** The machine or empty ring drawn nearest to a finger. What's drawn is what can be touched, however worn the ground under it is. */
  aimed(X, Y) {
    const w = this.sim.w, L = w.land, tool = this.hand.tool === 2; if (w.mode === 1 || w.mode === 3) return null
    let best = null, low = 30; for (let i = 0; i < L.lip_count; i++) { const l = L.lips[i], k = w.rigs[i].kind; if (!k && !tool || k === 4 && !tool) continue; const [x, y, front] = this.view.project(l.x, l.y, Math.max(l.level, L.ground[Math.round(l.y) * 128 + Math.round(l.x)]) + .35), d = Math.hypot(x - X, y - Y); if (front && d < low) { low = d; best = i } }
    return best
  }
  use(i, x, y) { const k = this.sim.w.rigs[i].kind; if (this.hand.tool === 2) this.ui.rigMenu(i, x, y); else { this.sim.call('tap', i); if (k === 1) this.audio.play('tap', .7) } }
  refused(p) { this.refuse = p }
  tapped(p) { if (p.miss) return; const k = this.kindAt(p); if (this.hand.tool === 2) return; if (k === C.BANK) { this.audio.play('clink', .5); this.aside('bank') } else if (k === C.STONE) { this.audio.play('clink', .7); this.aside('stone') } else if (k === C.CLAY) { this.audio.play('clink', .4, .8); this.view.spray.dust(p.x, p.y, p.h, this.view.reach, 5); this.aside('clay') } }
  tool(n) {
    const b = this.sim.w.book, m = this.sim.w.mode; if (m !== 0 && m !== 3) return
    if (n === 1 || n === 2 && this.knows(C.BARROW) || n === 3 && this.pegs()) { this.hand.tool = n - 1; this.audio.play('tap', .7); if (n === 3) { const w = this.sim.w; let k = 0; for (let i = 0; i < w.land.lip_count; i++) if (w.rigs[i].kind) k++; const free = Math.max(0, w.stats.slots - k); this.say(free ? `Pick a ring to place a machine. ${free} spare` : 'Every machine is out. Pick one to move or change it') } }
    if (n === 4 && m === 0 && b.rank[C.VALVE]) { if (this.sim.call('valve')) { this.audio.play('siphon', .9); this.aside('valve') } else this.audio.play('clink', .4) }
    if (n === 5 && m === 0 && b.rank[C.MENDER]) for (let i = 0; i < 4; i++) this.sim.call('mend', i)
  }
  cycle() { const has = [true, this.knows(C.BARROW), this.pegs()]; let n = this.hand.tool; do n = (n + 1) % 3; while (!has[n]); this.tool(n + 1) }
  jump(dx, dy) {
    const w = this.sim.w, h = this.hand, spots = []; for (let i = 0; i < w.land.lip_count; i++) if (w.rigs[i].kind || h.tool === 2) spots.push(w.land.lips[i])
    for (let i = 0; i < 4; i++) { const s = w.springs[i]; if (s.pool < 255) { const p = w.land.pools[s.pool]; for (const f of [-.5, 0, .5]) { const x = p.x + p.rx * f, y = this.sim.call('crest', i, x); if (y > 0) spots.push({x, y}) } } }
    const pr = s => this.view.project(s.x, s.y, this.view.ground(s.x, s.y)), [x, y] = pr(h); let best = null, low = 1e9
    for (const s of spots) { const [a, b] = pr(s), u = (a - x) * dx + (b - y) * dy, v = Math.abs((a - x) * dy) + Math.abs((b - y) * dx); if (u < 14) continue; const q = u + v * 2; if (q < low) { low = q; best = s } }
    if (best) { h.x = best.x; h.y = best.y; h.live = true; this.input.steer = true }
  }
  openMap() { if (this.playing && this.sim.w.mode === 0 && !$('mapbtn').hidden) this.ui.map.open() }
  bought(i) {
    this.audio.play('buy', .9); this.audio.sting()
    const k = {[C.GOAT]: 'goat0', [C.BEAVER]: 'beaver', [C.NOD]: 'nod', [C.TORRENT]: 'torrent', [C.PATIENCE]: 'patience', [C.THUMB]: 'thumb', [C.DUCK]: 'duck'}[i]; if (k) this.aside(k)
    if (i === C.CREST) this.view.cam.jolt(.2)
  }
  travel(r) {
    const b = this.sim.w.book; if (!this.playing || r < 0 || r >= b.opened || r === b.reach) return; const d = r - b.reach
    this.input.release(); if (!this.act('travel', r)) return
    this.arrive(d)
  }
  arrive(d) { const c = this.view.cam; this.hand.x = this.ending ? 82 : 66; this.hand.y = this.ending ? 29 : Math.max(20, this.sim.call('crest', 0, 71)); this.hand.live = false; this.input.steer = false; this.hand.tool = 0; this.chain = 0; c.reach = this.sim.w.book.reach; c.now.z -= d * 73.44; c.home(this.sim.w.book.reach); c.vista(this.seenVista?.[c.reach] ? 1.2 : 4); (this.seenVista ||= {})[c.reach] = 1; this.audio.reach = this.sim.w.book.reach; this.audio.play('map', .6); this.ui.hint(''); this.banner(); this.ask(1.6) }
  banner() { const r = REACH[this.sim.w.book.reach], e = $('receipt'); e.innerHTML = `<b>${r.name}</b>${r.sub}`; e.classList.add('on'); clearTimeout(this.ui.rt); this.ui.rt = setTimeout(() => e.classList.remove('on'), 3400) }
  dry(weather) {
    $('fade').style.background = '#e9b98a'; $('fade').style.opacity = 1
    setTimeout(() => { if (this.act('dry', weather)) { this.hand.tool = 0; this.view.survey(this.sim); this.view.reach = -1; const n = this.sim.w.book.year; this.arrive(0); this.view.cam.home(0, true); this.ui.map.pick = 79; this.aside(n === 1 ? 'dry1' : n === 2 ? 'dry2' : 'dry3'); setTimeout(() => this.ui.map.open(79), 900) } $('fade').style.opacity = 0 }, 1300)
  }
  valley(i) { const t = i < 12 ? trials[i] : {seed: Math.random() * 1e6 | 0, par: 5}; this.trial = i; this.judged = false; if (this.sim.call('valley', t.seed, i, t.par)) { this.view.reach = -1; this.hand.live = false; this.audio.reach = i % 3; this.view.cam.home(0, true); this.ui.hint(i < 12 ? `Dig what you like first. Then one notch: beat ${t.par} basins.` : '') } }
  leave() { this.sim.call('leave_valley'); this.view.reach = -1; this.view.survey(this.sim); this.arrive(0); this.view.cam.home(this.sim.w.book.reach, true) }
  // ---- Saves ----
  packed() { return pack(this.sim) }
  async save() { if (!this.playing || this.wiping || this.sim.w.mode === 1 || this.sim.w.mode === 3 || this.saving) return; this.saving = true; this.saved = 0; try { const old = await store.get(); await store.put(await pack(this.sim)); if (old && (this.saves = (this.saves || 0) + 1) % 6 === 0) await store.keep(old) } catch (e) { if (!this.warned) { this.warned = true; this.ui.hint('This browser won\'t let the game save. Copy your save from the menu.') } } this.saving = false }
  async load(bytes) {
    const back = await pack(this.sim)
    try { const when = await unpack(this.sim, bytes); this.settle(); const s = (Date.now() - when) / 1000; if (s > 60) this.returned(s) } catch (e) { await unpack(this.sim, back); this.settle(); throw e }
    await this.save()
  }
  settle() { this.seen = this.sim.w.serial; this.queue = []; this.view.survey(this.sim); this.view.reach = -1; this.ui.shown = this.sim.w.book.marks; this.view.cam.home(this.sim.w.book.reach, true); this.audio.reach = this.sim.w.book.reach }
  async wipe() { this.wiping = true; try { await store.wipe() } catch { /* nothing was kept */ } location.reload() }
  say(t) { this.ui.hint(t); setTimeout(() => this.ui.hint(''), 2500) }
  // ---- Voices ----
  speak(key, lines, gap = 0) { lines.forEach(([who, text], i) => this.queue.push({id: key + '-' + i, who, text, gap: i ? .25 : gap})) }
  aside(k) { if (k === 'goat0') return; const a = ASIDE[k]; if (a && this.sim.call('tell', a[0])) this.speak('x-' + k, a[1], .3) }
  ask(gap = .8) { const b = this.sim.w.book, k = b.reach * EACH + b.task[b.reach], n = ORDER[k]; if (b.task[b.reach] < EACH && this.sim.w.mode === 0 && this.sim.call('tell', 32 + k)) this.speak('a' + n, ASK[n], gap) }
  async talk() {
    if (this.talking || !this.queue.length || !this.playing) return
    this.talking = true
    while (this.queue.length) {
      const l = this.queue.shift(); await wait(l.gap)
      if (l.who === 'H') this.audio.play('pipe', .22)
      const d = await this.audio.say(l.id, l.who); this.who = l.who
      this.ui.caption(l.who, l.text); this.log.push(l.text); await wait(Math.max(d + .35, d ? 0 : 1.1 + l.text.length * .052)); this.ui.caption(null)
      l.then?.()
    }
    this.who = null; this.talking = false
  }
  // ---- News ----
  news() {
    const w = this.sim.w, n = w.serial; if (n - this.seen > 64 || n < this.seen) this.seen = Math.max(0, n - 64)
    for (; this.seen < n; this.seen++) { const s = w.signals[this.seen % 64]; this.hear(s.kind, s.which, s.x, s.y, s.value) }
  }
  hear(k, which, x, y, v) {
    const {audio: a, view, ui} = this, w = this.sim.w, sp = view.spray, r = view.reach, cx = clamp(x, 1, 126), cy = clamp(y, 1, 206), i = Math.round(cy) * 128 + Math.round(cx), h = Math.max(w.land.look_a[i * 4], w.land.look_a[i * 4 + 1])
    const pan = x ? view.project(cx, cy, h)[0] / innerWidth * 2 - 1 : 0, jolt = q => view.cam.jolt(q)
    if (LINKS.has(k) && w.flood.on) { this.chain++; a.link(this.chain); ui.hit(); if (this.chain === 20) this.aside('chain') }
    if (v >= 1 && x && w.mode % 3 === 0 && k !== C.SAY_BREACH && k !== C.SAY_SHUT) ui.pop(cx, cy, h, '+' + num(v), v > w.flood.pay * .2 && k !== C.SAY_PAY)
    switch (k) {
      case C.SAY_BREACH: if (!v) this.chain = w.flood.links; a.play('breach', .9, 1, pan); a.play('slump', .55, .9, pan); jolt(.6); view.cam.nudge(1); if (!prefs.all.still) this.slowmo = .34; sp.burst(cx, cy, h, r); sp.splash(cx, cy, h, r, 50, 3.4, [0, 1.8]); for (let q = 0; q < 16; q++) view.rubble.drop(cx + (Math.random() - .5) * 5, cy, h + .1, r, .12 + Math.random() ** 2 * .42, 1); view.tamsin.gasp(); this.breaches = (this.breaches || 0) + 1; if (this.first) { this.first = false; ui.hint('') } if (this.breaches === 2) this.aside('first'); break
      case C.SAY_BASIN: sp.glint(cx, cy, h, r, 12, [.55, 1, .9]); a.play('i_boom', .25, 1.2, pan); break
      case C.SAY_SPILL: sp.splash(cx, cy, h, r, 16, 2); break
      case C.SAY_WHEEL: a.play('tap', .8, .7, pan); sp.splash(cx, cy, h, r, 24, 3); break
      case C.SAY_OPEN: a.play('open', .7, 1, pan); sp.splash(cx, cy, h, r, 26, 2.4); jolt(.12); break
      case C.SAY_SHUT: a.play('shut', .7, 1, pan); break
      case C.SAY_TIP: a.play('tip', .8, .92 + Math.random() * .16, pan); sp.splash(cx, cy, h, r, 60, 3.6); jolt(.3); break
      case C.SAY_BURST: a.play('burst', 1, 1, pan); sp.clods(cx, cy, h, r, 34, [.30, .17, .08]); sp.splash(cx, cy, h, r, 40, 3); jolt(.35); this.aside('burst'); break
      case C.SAY_SPROUT: a.play('tap', .5, 1.6, pan); sp.glint(cx, cy, h, r, 9, [.6, 1, .35]); break
      case C.SAY_GOAT: a.play('goat', .9, .95 + Math.random() * .12, pan); sp.splash(cx, cy, h, r, 26, 3); this.aside('goat'); view.tamsin.cheer(1.5); break
      case C.SAY_BREAK: a.play('smash', .7, .9 + Math.random() * .2, pan); sp.clods(cx, cy, h, r, 34); jolt(.4); if (w.book.rank[C.BOULDER]) this.aside('boulder'); break
      case C.SAY_CLINK: a.play('clink', .5, .9 + Math.random() * .2, pan); break
      case C.SAY_STONE: a.play('clink', .5, .7, pan); this.aside('bank'); break
      case C.SAY_TASK: a.fanfare(); ui.receipt({pay: v, links: 0}, 'Hob is pleased'); view.tamsin.cheer(2.4); $('task').classList.add('done'); setTimeout(() => $('task').classList.remove('done'), 1500); this.speak('d' + ORDER[which], DONE[ORDER[which]], .4); this.queue.at(-1).then = () => this.ask(1); this.hold = 1; break
      case C.SAY_MEND: a.play('mend', .7, 1, pan); sp.dust(cx, cy, h, r, 14); break
      case C.SAY_FULL: if (w.mode === 0) a.sting(); break
      case C.SAY_STORM: a.play('storm', .9); this.storm = 5; this.aside('storm'); jolt(.4); break
      case C.SAY_FIND: a.sting(); ui.receipt({pay: v, links: 0}, 'Found ' + FINDS[which]); this.aside('find'); break
      case C.SAY_GOLD: a.play('i_kal', .5, 1.5, pan); sp.glint(cx, cy, h, r, 10); this.aside('gold'); break
      case C.SAY_RECEIPT: if (v >= 1 && w.mode !== 1) ui.receipt(w.last, v >= w.book.best_pay && w.book.floods > 2 && w.mode !== 3 ? 'Best yet' : ''); this.chain = 0; if (w.mode === 3 && !this.judged) this.judge(); else if (w.mode === 0 && v >= w.book.best_pay && w.flood.far > .75 && !view.cam.own && (this.vistaAt || 0) < w.book.clock) { this.vistaAt = w.book.clock + 240; view.cam.vista(5) } break
      case C.SAY_FISH: a.play('fish', .7, 1, pan); sp.splash(cx, cy, h, r, 18, 3.6); break
      case C.SAY_NOD: a.play('dig1', .5, .9, pan); sp.clods(cx, cy, h, r, 14); break
      case C.SAY_KING: this.aside('king'); jolt(.4); break
      case C.SAY_REACH: if (which < 4) this.opened = which; break
      case C.SAY_RAIN: break
      case C.SAY_LIFT: a.play('siphon', .8, 1, pan); break
      case C.SAY_HUM: a.play('i_cello', .5, 1.5); this.aside('hum'); break
      case C.SAY_STAGE: this.stage(which); break
      case C.SAY_SEA: this.ended(); break
    }
  }
  judge() { this.judged = true; const n = this.sim.w.last.basins, s = this.sim.call('judge'), t = this.trial < 12; setTimeout(() => this.ui.card(t ? ['Not this time', 'A fair cut', 'On the mark', 'Your grandmother would be furious'][s] : 'Well cut', `<p>${n} ${n === 1 ? 'basin' : 'basins'} from one notch${t ? `. Par is ${trials[this.trial].par}` : ''}.</p>${t ? `<p style="font-size:44px;color:#d98a1d;letter-spacing:6px" aria-label="${s} of 3 stars">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</p>` : ''}`, [['Again', () => { this.ui.close(); this.valley(this.trial) }, s === 3 ? '' : 'main'], ['Other valleys', () => { this.ui.close(); this.ui.valleys() }, s === 3 ? 'main' : ''], ['Home', () => { this.ui.close(); this.leave() }]], {firm: true}), 1200) }
  // ---- The last flood ----
  stage(n) {
    if (n === 10) return this.speak('f-float', LAST.float, .5)
    if (n === 0) return this.speak('f-start', LAST.start, .2)
this.view.survey(this.sim, n - 1); this.view.cam.home(n); this.view.cam.now.z -= 73.44; this.hand.live = false; this.lead = 8; this.audio.reach = n; this.speak('f-s' + n, LAST['s' + n], .8)
  }
ended() {
    this.finished = true; this.view.cam.film = null; this.speak('f-sea', LAST.sea, 1.5)
    this.queue.at(-1).then = () => { this.view.lit = true; this.audio.fanfare(); this.climb(17); this.speak('f-end', LAST.end, 5); this.queue.at(-1).then = () => setTimeout(() => this.roll(), 7000) }; this.save()
  }
  /** Back up the whole stair, to where the game began. */
  climb(secs) {
    const c = this.view.cam, n = c.now, at = c.reach * 73.44; for (let r = 0; r < 4; r++) this.view.survey(this.sim, r)
    this.film = {t: 0, secs, from: {x: n.x, z: n.z + at, y: c.mid, yaw: n.yaw, pitch: n.pitch, dist: n.dist, fov: n.fov}}; c.reach = 3; c.vista(1e9); const v = {...c.to}; this.film.to = {...v, y: 36}; c.to.z -= 3 * 73.44
  }
  fly(dt) {
    const f = this.film; if (!f) return; f.t = Math.min(1, f.t + dt / f.secs); const e = f.t * f.t * f.t * (f.t * (f.t * 6 - 15) + 10), q = {}; for (const k in f.to) q[k] = f.from[k] + (f.to[k] - f.from[k]) * e
    q.dist += Math.sin(e * Math.PI) * 26; q.z -= this.view.cam.reach * 73.44; this.view.cam.film = q
  }
  roll() {
    const s = document.createElement('section'); s.id = 'credits'
    s.innerHTML = `<div class="roll"><h2>One Small Notch</h2><p>For everybody who kept a bit back, and everybody who let it go.</p><h3>Tamsin Oke</h3><p>dug</p><h3>Hob</h3><p>kept the books, and came upstairs</p><h3>Biscuit</h3><p>was in the kitchen</p><h3>Design, code, words and direction</h3><p>Claude, with nearbycoder</p><h3>Rules and water</h3><p>written in Blood</p><h3>Voices</h3><p>synthetic, by ElevenLabs text to speech</p><h3>Sound and single notes</h3><p>generated with ElevenLabs, played live by the game</p><h3>Concept art</h3><p>generated with OpenAI ImageGen</p><h3>Drawn with</h3><p>Three.js</p><h3>Lettering</h3><p>Federo, Alegreya Sans</p><h3>${num(this.sim.w.book.floods)} floods. ${num(this.sim.w.book.totals[0])} spadefuls.</h3><p>One sea.</p><p style="margin-top:60px">Thank you for digging.</p></div><button class="btn">Go home</button>`
    document.body.append(s); this.held = false; const roll = s.firstChild, end = () => { if (this.rolled) return; this.rolled = true; s.remove(); this.view.wide = this.finished = false; this.film = this.view.cam.film = null; this.sim.call('after'); $('hud').classList.remove('last'); this.view.reach = -1; this.view.survey(this.sim); this.arrive(0); this.view.cam.home(0, true); this.save(); this.aside('after') }
    this.rolled = false; const T = prefs.all.still ? 26 : 34, an = roll.animate([{transform: 'translate(-50%,0)'}, {transform: `translate(-50%,-${roll.offsetHeight + innerHeight}px)`}], {duration: T * 1000}); an.onfinish = end
    const b = s.querySelector('button'); b.onclick = end; b.focus()
  }
  // ---- The clock ----
  tick(t) {
    const dt = this.last ? Math.min(.1, (t - this.last) / 1000) : 1 / 60, raw = this.last ? t - this.last : 16; this.last = t
    this.pace(raw); this.advance(dt); this.view.render()
  }
  /** Drop a tier when frames keep arriving late. */
  pace(ms) { if (prefs.all.tier !== 'auto' || document.hidden || ms > 400) return; this.slow.push(ms); if (this.slow.length < 150) return; const a = this.slow.sort((x, y) => x - y)[90]; this.slow = []; if (a > 21.5 && this.autoTier !== 'low') { this.autoTier = this.autoTier === 'high' ? 'medium' : 'low'; this.view.use(this.autoTier) } }
  advance(dt) {
    const s = this.sim, h = this.hand
    this.input.update(dt)
    if (h.down && !this.playing && h.live) this.start(this.away)
    if (h.down && this.ending && this.kindAt(h) === C.BANK) { if (s.call('last')) { this.view.reach = -1; this.hand.tool = 0; this.lead = 8; this.queue.length = 0; $('hud').classList.add('last'); this.ui.hint('') } }
    const slow = this.slowmo > 0 ? .4 : 1; this.slowmo = Math.max(0, (this.slowmo || 0) - dt)
    this.acc = Math.min(this.acc + dt * this.speed * slow, .09)
    let bite = 0, any = false
    while (this.acc >= DT) { s.step(h.tool === 1 ? 1 : 0, h.down && h.tool !== 2, h.x, h.y); this.acc -= DT; bite += s.w.bite; any = true }
    if (any) s.call('look')
    this.news(); this.sense(dt, bite); this.talk(); this.direct(dt); this.fly(dt)
    this.view.update(s, dt, h, this.opts)
    this.ui.update(dt)
    if ((this.saved += dt) > 25) this.save()
  }
  /** What the camera should care about just now. */
  direct(dt) {
    const w = this.sim.w, b = w.book, h = this.hand, c = this.view.cam, f = w.flood, flooding = f.on === 1 && w.mode !== 2; let box = null
    const add = (x0, y0, x1, y1) => { box = box ? {x0: Math.min(box.x0, x0), y0: Math.min(box.y0, y0), x1: Math.max(box.x1, x1), y1: Math.max(box.y1, y1)} : {x0, y0, x1, y1} }
    if (w.mode === 1 || w.mode === 2) {
      this.view.wide = true; if (c.own && c.quiet < 5 || w.mode === 2) return
      // Keep the front of the last flood in the frame, all the way down.
      const L = w.land; let row = 0; for (let y = 200; y > 8 && !row; y--) { let n = 0; for (let x = 20; x < 108; x += 2) { const i = y * 128 + x; if (L.water[i] > .07 && L.speed[i] > .7) n++ } if (n > 3) row = y }
      if (w.stage === 0 && w.springs[0].state === 1) row = 0
      this.lead = Math.max(this.lead || 8, row); c.own = false; c.mood = 'last'; c.rate = .9
      const y1 = Math.min(206, this.lead + 34); Object.assign(c.to, c.frame({x0: 14, x1: 114, y0: Math.max(2, y1 - 88), y1}, .5, 40)); return
    }
    for (let i = 0; i < 4; i++) { const s = w.springs[i]; if (s.pool > 23) continue; const q = w.land.pools[s.pool], far = b.reach > 0 && flooding && s.state !== 1 && s.state !== 2; if (!far) add(q.x - q.rx * .85, q.y - 2, q.x + q.rx * .85, q.y + q.ry + 15) }
    if (flooding && box) { box.y1 = Math.max(box.y1, Math.min(204, f.far * 200 + 12)); if (f.far > .45) box.y0 = Math.min(box.y0 + (f.far - .45) * 100, box.y1 - 60) }
    if (h.tool === 2 || h.tool === 1) { box = {x0: 20, y0: 10, x1: 108, y1: 190} }
    if (c.look > 0 && h.down) c.look = .001
    // Going home for the last cut: the great bank is what matters now, behind the spring.
    if (this.ending && !flooding && h.tool === 0) box = {x0: 38, y0: 2, x1: 94, y1: 50}
    c.direct(dt, {flooding, box, busy: h.down || this.input.mode === 'dig' || this.input.mode === 'sweep'})
    this.view.wide = this.finished || c.mood === 'vista' || c.mood === 'title' || c.now.fov > (c.tall ? 50 : 42)
  }
  /** Stand up straight and look down the whole stair. */
  lookout() { const c = this.view.cam; if (!this.playing || this.sim.w.mode === 1 || this.sim.w.mode === 2) return; if (c.mood === 'vista' && c.look > 0) c.look = .001; else c.vista(8); this.audio.play('map', .4) }
  sense(dt, bite) {
    const s = this.sim, w = s.w, b = w.book, h = this.hand, v = this.view, L = w.land, over = h.live && this.diggable(h)
    const plan = b.rank[C.MAP] && w.mode === 0 && !h.down && h.tool < 2 && h.live && !w.flood.on && this.nearDam(h) ? h : null
    this.opts = {map: plan, reeds: b.rank[C.REED], lilies: b.rank[C.LILY], pegs: h.tool === 2, ring: over && this.sim.w.mode !== 2 && (h.down || this.input.steer || this.input.kind === 'mouse'), talking: this.who === 'H', lit: v.lit, watch: this.chain > 0 ? .2 : null}
    $('view').classList.toggle('dig', over && this.input.kind === 'mouse' && !this.input.steer && h.tool !== 2)
    if (bite > .02) { this.still = 0; this.nib = (this.nib || 0) - dt; const g = v.ground(h.x, h.y); if (this.nib <= 0) { this.nib = .13; this.audio.play('dig' + (1 + Math.random() * 3 | 0), .5, .85 + Math.random() * .35); v.spray.clods(h.x, h.y, g, v.reach, 7) } } else if (!h.down) this.nib = 0
    // Falls, seen and heard.
    let flow = 0, wheel = 0
    for (let i = 0; i < L.lip_count; i++) { const l = L.lips[i]; flow += l.flow; if (w.rigs[i].kind === 1) wheel += w.rigs[i].speed; if (l.flow > .35 && Math.random() < l.flow * dt * 14 * v.spray.budget) { const x = l.x + l.dx * 3, y = l.y + l.dy * 3, k = Math.round(clamp(y, 1, 206)) * 128 + Math.round(clamp(x, 1, 126)); v.spray.splash(x + (Math.random() - .5) * 4, y, L.look_a[k * 4 + 1], v.reach, 3, 1.4 + l.flow, [-l.dx * 1.2, l.dy * 1.2]) } }
    let out = 0; for (const q of w.springs) if (q.state === 2) { out += q.out; if (Math.random() < q.out * dt * .9) { const y = q.cut_y + 4, k = Math.round(clamp(y, 1, 206)) * 128 + Math.round(clamp(q.cut_x, 1, 126)); v.spray.splash(q.cut_x + (Math.random() - .5) * 5, y, L.look_a[k * 4 + 1], v.reach, 5, 2.6, [0, 2.4]) } } else out += q.out * .4
    if (this.storm > 0) this.storm -= dt
    if (w.rain > 0 || this.storm > 0) for (let i = 0; i < 260 * dt * 10 * v.spray.budget * .1; i++) { const x = Math.random() * 126, y = Math.random() * 206; v.spray.one((64 - x) * .36, v.cam.mid + 16 + Math.random() * 8, y * .36 + v.reach * 73.44, 0, -16, 0, 0, .05, 1.6, null, {g: 6, drag: 0, floor: v.ground(x, y)}) }
    this.audio.update(dt, {out, flow, green: w.green, wheel, rain: w.rain > 0 || this.storm > 0, hum: b.rank[C.HUM] && w.springs.some(q => q.state === 1 && q.hum > 0), sea: w.mode === 2 || b.won && b.reach === 3 ? .8 : 0, far: w.flood.on ? w.flood.far : 0, links: w.flood.on ? this.chain : 0, score: w.mode === 1 || w.mode === 2 ? 1 : this.playing ? .06 : .1})
    // A half-cut notch holds. Say so, or nobody knows what the water is waiting for.
    if (w.mode === 1 && w.stage === 0) { this.still += dt; this.ui.hint(this.still > 2.5 ? {mouse: 'Drag right across the bank, until the water finds the notch', touch: 'Drag right across the bank, until the water finds the notch', key: 'Hold Space and walk right across the bank, until the water finds the notch', pad: 'Hold A and walk right across the bank, until the water finds the notch'}[this.input.kind] : ''); return }
    if (w.mode === 1 && w.stage === 1 && this.still) { this.still = 0; this.ui.hint('') }
    if (!this.playing || w.mode === 1 || w.mode === 2) return
    // Nudges, only when nothing has happened for a while.
    this.still += dt; const ready = w.springs[0].state === 1 && w.springs[0].dug === 0
    if (b.floods === 0 && this.still > 2.5) this.ui.hint({mouse: 'Hold the button and drag the spade across the dam', touch: 'Drag your finger across the dam', key: 'Arrows move the spade. Hold Space to dig', pad: 'Left stick moves the spade. Hold A to dig'}[this.input.kind])
    else if (b.floods === 1 && ready && this.still > 6) this.ui.hint('The spring is full again. Try another spot')
    else if (b.floods > 0 && b.floods < 9 && !w.flood.on && ready && this.still > 14) this.ui.hint('Cut the dam whenever you like')
    else if (this.ending && !w.flood.on && this.still > 4) this.ui.hint({mouse: 'The great bank is behind the spring. Drag the spade across it', touch: 'The great bank is behind the spring. Drag your finger across it', key: 'The great bank is behind the spring. Down arrow, and hold Space', pad: 'The great bank is behind the spring. Pull the stick down and hold A'}[this.input.kind])
    else if (this.still < 1) this.ui.hint('')
    if (this.still > 75) this.aside('idle')
    if (w.ducks && b.rank[C.DUCK]) this.aside('duck'); if (w.frogs && b.rank[C.FROG]) this.aside('frog')
    if (b.year === 0 && s.call('can_dry') && s.call('lesson') >= 4) this.aside('tired')
    if (this.opened != null && !this.queue.length && !this.talking) { const r = this.opened; this.opened = null; this.ui.card(REACH[r].name, `<p>${REACH[r].sub}.</p><p>The way down is open. You can walk back up whenever you like.</p>`, [['Go down', () => { this.ui.close(); this.travel(r) }, 'main'], ['Stay here a while', () => this.ui.close()]]) }
  }
}
const app = globalThis.notch = new App()
app.boot().catch(e => { console.error(e); const l = $('loading'); if (l) l.innerHTML = `<p style="max-width:24em;text-align:center;padding:1em">${e.message}</p>` })
