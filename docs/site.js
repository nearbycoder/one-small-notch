// The page is a dry stair. The dam at the top is the game's own dam, run by
// the game's own water. Cut it, and the flood carries on down the page.
import {Sim} from './play/js/sim.js'
import {View} from './play/js/view/world.js'
import {pick} from './play/js/camera.js'
const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const steps = [...document.querySelectorAll('.step')].map((el, i) => ({el, c: el.querySelector('canvas'), floor: el.nextElementSibling, fill: 0, on: false, i, bits: [], life: null}))
let broken = false, bottom = 0, seaOn = false, last = 0, sound = null

// ---- Sound, only after a click ----
const clip = (url, v = .8) => { sound?.pause(); const a = new Audio(url); a.volume = v; a.play().catch(() => {}); return a }
const pipe = (who, t, ms = 3600) => { const p = $('pipe'); p.innerHTML = ''; const b = document.createElement('b'); b.textContent = who; p.append(b, t); p.classList.add('on'); clearTimeout(pipe.t); pipe.t = setTimeout(() => p.classList.remove('on'), ms) }
for (const b of document.querySelectorAll('.say')) b.onclick = () => { sound = clip(`play/audio/voice/${b.dataset.v}.mp3`); b.classList.add('on'); sound.onended = sound.onpause = () => b.classList.remove('on') }

// ---- The dam ----
async function dam() {
  const cv = $('live'); if (!document.createElement('canvas').getContext('webgl2')) return
  const sim = await Sim.load('play/game.wasm'); sim.fresh(11); for (const [i, n] of [[11, 3], [12, 2], [13, 1]]) sim.w.book.rank[i] = n; sim.wake(); sim.w.book.opened = 1
  const small = innerWidth < 800, view = await View.make(cv, small ? 'low' : 'medium', sim, 'play/'), hand = {x: 70, y: 50, down: false, live: false, tool: 0}
  let acc = 0, t0 = 0, swing = null, seen = true, seenSignal = sim.w.serial, slow = []
  const c = view.cam, size = () => { const r = cv.parentElement.getBoundingClientRect(); view.stage.size(r.width, r.height, Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5)); c.vista(0, true); if (!c.tall) { c.to.x = c.now.x = -1; c.to.yaw = c.now.yaw = .27 } }
  c.reduced = calm; size(); addEventListener('resize', size); new IntersectionObserver(e => { seen = e[0].isIntersecting; t0 = 0 }).observe(cv)
  hand.y = sim.call('crest', 0, 70); view.wide = true
  const notch = x => { if (swing || sim.w.springs[0].state !== 1) return; x = clamp(x, 40, 90); swing = {x, y: sim.call('crest', 0, x), t: 0} }
  const at = e => { const r = cv.getBoundingClientRect(); return pick(view.stage.cam, (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, sim.w.land, view.reach) }
  cv.onpointerdown = e => { const p = at(e), y = sim.call('crest', 0, clamp(p.x, 40, 90)); if (Math.abs(p.y - y) < 16) notch(p.x); else if (++cv.pokes > 4) { cv.pokes = 0; pipe('Hob', 'That\'s a hill, that is.') } }
  cv.pokes = 0; $('cut').onclick = () => notch(62 + Math.random() * 14)
  const step = dt => {
    if (swing) { swing.t += dt; hand.live = hand.down = true; hand.x = swing.x; hand.y = swing.y - 7 + 14 * clamp(swing.t / .5); if (swing.t > .5) { hand.down = false; swing = null } }
    acc = Math.min(acc + dt, .07); while (acc >= 1 / 60) { sim.step(0, hand.down, hand.x, hand.y); acc -= 1 / 60 } sim.call('look')
    for (; seenSignal < sim.w.serial; seenSignal++) { const s = sim.w.signals[seenSignal % 64]; if (s.kind === K.SAY_BREACH) { const h = view.ground(s.x, s.y); view.spray.burst(s.x, s.y, h, 0); view.tamsin.gasp(); c.jolt(.4); if (!broken) flood(); $('cut').hidden = true } }
    if (sim.w.springs[0].state === 1 && broken && $('cut').hidden) { $('cut').hidden = false; $('cut').innerHTML = '<span>It\'s full again.</span> <b>Again?</b>' }
    view.update(sim, dt, hand, {watch: sim.w.flood.on ? .2 : null})
  }
  const {constants: K} = await import('./play/js/layout.js')
  const loop = t => { requestAnimationFrame(loop); if (!seen || document.hidden) return; const dt = t0 ? Math.min(.05, (t - t0) / 1000) : 1 / 60; if (t0 && slow.length < 90) { slow.push(t - t0); if (slow.length === 90 && slow.sort((a, b) => a - b)[50] > 26) view.use('low') } t0 = t; step(dt); view.render() }
  step(1 / 60); view.render(); cv.classList.add('on'); requestAnimationFrame(loop); globalThis.dam = {sim, view, notch, step}
}
/** The page's own water sets off a moment after the real thing. */
function flood() { broken = true; setTimeout(() => { steps[0].on = true }, calm ? 0 : 2600) }

// ---- The steps ----
const SHAPE = steps.map((_, i) => ({in: [.62, .28, .74, .35, .66][i], out: [.28, .74, .35, .66, .30][i]}))
function draw(s, t, dt) {
  const r = s.el.getBoundingClientRect(); if (r.bottom < -80 || r.top > innerHeight + 80) return
  const c = s.c, k = Math.min(devicePixelRatio || 1, 2), W = r.width, H = r.height; if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k) }
  const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H)
  const f = SHAPE[s.i], rim = x => 26 + Math.sin(x * .011 + s.i * 2) * 5 + Math.sin(x * .027 + s.i) * 3, bed = x => { const u = x / W; return H - 34 - Math.sin(Math.min(1, u * 5) * 1.57) * 0 + 10 * Math.sin(u * 9 + s.i) - (Math.max(0, .08 - u) + Math.max(0, u - .92)) * 900 }
  const poly = (top, col, low = H + 2) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, low); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, top(x)); g.lineTo(W, low); g.fill() }
  const damp = clamp(s.fill * 1.6)
  // Back wall, water, then the near lip.
  poly(rim, mix([150, 62, 40], [96, 42, 30], damp)); poly(x => rim(x) + 16, mix([190, 96, 62], [120, 56, 40], damp)); poly(x => rim(x) + 34, mix([165, 70, 46], [104, 46, 34], damp))
  if (s.fill > .001) {
    const lvl = H - 22 - s.fill * (H - 66), wave = x => lvl + Math.sin(x * .03 + t * 2.2) * 1.8 * (1 + s.rush) + Math.sin(x * .013 - t * 1.4) * 2.2, a = Math.min(1, s.spread * 1.15) * W, x0 = f.in * W - a, x1 = f.in * W + a
    g.save(); g.beginPath(); g.moveTo(Math.max(0, x0), H); for (let x = Math.max(0, x0); x <= Math.min(W + 7, x1); x += 7) g.lineTo(x, wave(x)); g.lineTo(Math.min(W, x1), H); g.clip()
    const q = g.createLinearGradient(0, lvl, 0, H), m = s.rush; q.addColorStop(0, mix([92, 226, 205], [196, 150, 104], m)); q.addColorStop(.5, mix([26, 160, 150], [150, 92, 54], m)); q.addColorStop(1, mix([9, 88, 92], [104, 56, 32], m)); g.fillStyle = q; g.fillRect(0, lvl - 8, W, H)
    g.strokeStyle = `rgba(214,255,236,${.30 * (1 - m)})`; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < W / 46; i++) { const x = i * 46 + Math.sin(t * .5 + i * 1.7) * 12, y = lvl + 16 + (i * 37 % 50) + Math.sin(t * .8 + i) * 3; g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 6, x + 27, y + 2); g.quadraticCurveTo(x + 38, y + 7, x + 48, y) } g.stroke(); g.restore()
    g.strokeStyle = 'rgba(240,255,248,.85)'; g.lineWidth = 2.2; g.beginPath(); for (let x = Math.max(0, x0); x <= Math.min(W + 7, x1); x += 7) x === Math.max(0, x0) ? g.moveTo(x, wave(x)) : g.lineTo(x, wave(x)); g.stroke()
    // The fall that feeds it.
    if (s.rush > .03 || s.i) { const x = f.in * W, w = 16 + 22 * s.rush; const v = g.createLinearGradient(0, 0, 0, lvl); v.addColorStop(0, `rgba(240,255,250,${.5 + s.rush * .4})`); v.addColorStop(1, `rgba(150,235,220,${.45 + s.rush * .4})`); g.fillStyle = v; g.beginPath(); g.moveTo(x - w * .5, -4); g.quadraticCurveTo(x - w * .6, lvl * .5, x - w * .75, lvl + 3); g.lineTo(x + w * .75, lvl + 3); g.quadraticCurveTo(x + w * .6, lvl * .5, x + w * .5, -4); g.fill()
      if (!calm && Math.random() < .5 + s.rush) s.bits.push({x: x + (Math.random() - .5) * w * 2, y: lvl, vx: (Math.random() - .5) * 90, vy: -40 - Math.random() * 110 * (.4 + s.rush), r: 1 + Math.random() * 3, t: 0}) }
    if (s.pet) { const x = (.5 + .36 * Math.sin(t * .17 + s.i)) * W; pet(g, x, wave(x), t, s.pet); s.px = x; s.py = wave(x) }
  }
  g.fillStyle = 'rgba(244,255,250,.9)'; s.bits = s.bits.filter(b => { b.t += dt; b.vy += 330 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); return b.t < .9 && b.y < H })
  const near = x => H - 26 + Math.sin(x * .009 + s.i * 3) * 6 + Math.sin(x * .031) * 2.5, out = f.out * W, nl = x => near(x) + (s.over ? Math.max(0, 1 - Math.abs(x - out) / 46) * 14 * s.over : 0)
  poly(nl, mix([240, 173, 72], [196, 128, 54], damp)); poly(x => nl(x) + 7, mix([217, 138, 99], [169, 173, 85], clamp(s.fill * 1.4 - .2)))
  // Grass on the lip, once it's had a drink.
  const gr = clamp(s.fill * 2 - 1); if (gr > 0) { g.lineCap = 'round'; for (let i = 0; i < W / 9; i++) { const x = i * 9 + (i * 53 % 7), h = (7 + i * 29 % 13) * gr, y = nl(x) + 4, sw = Math.sin(t * 1.6 + i * .7) * 2.2; g.strokeStyle = i % 3 ? '#5f8a2c' : '#87a83a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - h * .6, x + sw + (i % 5 - 2), y - h); g.stroke() } }
}
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`
/** Biscuit goes first. The ducks follow at a distance. */
function pet(g, x, y, t, kind) {
  g.save(); g.translate(x, y + Math.sin(t * 2) * 1.5); g.rotate(Math.sin(t * 1.3) * .05)
  if (kind === 'goat') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-4, -14, 15, 9, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(13, -26, 7, 5.500, .5, 0, 7); g.fill(); g.fillRect(6, -26, 7, 14); g.strokeStyle = '#7a5230'; g.lineWidth = 3; g.beginPath(); g.moveTo(10, -31); g.quadraticCurveTo(7, -41, 0, -39); g.stroke(); g.fillStyle = '#222'; g.beginPath(); g.arc(14, -28, 1.3, 0, 7); g.fill(); g.fillStyle = '#8b5a2e'; g.beginPath(); g.moveTo(-27, -9); g.lineTo(27, -9); g.quadraticCurveTo(24, 9, 12, 9); g.lineTo(-12, 9); g.quadraticCurveTo(-24, 9, -27, -9); g.fill(); g.strokeStyle = '#d9a35c'; g.lineWidth = 2.500; g.beginPath(); g.moveTo(-26, -5); g.lineTo(26, -5); g.stroke() }
  else for (const [dx, c] of [[0, '#8a5a34'], [34, '#e8dcc6'], [60, '#f0c24a']]) { g.save(); g.translate(-dx, Math.sin(t * 2.4 + dx) * 1.5); g.fillStyle = c; g.beginPath(); g.ellipse(0, -5, 12, 7, 0, 0, 7); g.fill(); g.fillStyle = dx ? c : '#1f6b45'; g.beginPath(); g.arc(9, -15, 5.500, 0, 7); g.fill(); g.fillStyle = '#e8952a'; g.fillRect(13, -16, 7, 3); g.restore() }
  g.restore()
}
steps[1].pet = 'goat'; steps[3].pet = 'ducks'
for (const s of steps) s.el.onclick = e => { const x = e.clientX - s.el.getBoundingClientRect().left; if (s.pet && s.fill > .4 && Math.abs(x - s.px) < 60) { if (s.pet === 'goat') { clip('play/audio/goat.mp3', .7); pipe('Tamsin', 'There\'s a goat in a bathtub.') } else { clip('play/audio/duck.mp3', .7); pipe('Hob', 'Ducks always know.') } } else if (s.fill > .2) for (let i = 0; i < 16; i++) s.bits.push({x, y: 60, vx: (Math.random() - .5) * 170, vy: -90 - Math.random() * 130, r: 1 + Math.random() * 3, t: 0}) }

// ---- The seabed ----
function sea(t) {
  const el = $('seabed'), r = el.getBoundingClientRect(); if (r.top > innerHeight) return
  const c = $('sea'), W = r.width, H = r.height; if (c.width !== Math.round(W) || c.height !== Math.round(H)) { c.width = Math.round(W); c.height = Math.round(H) }
  const g = c.getContext('2d'); g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(124,58,30,.28)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 46; i++) { const x = (i * 197) % W, y = 210 + (i * 131) % (H - 220); g.moveTo(x, y); g.lineTo(x + 24 + i % 5 * 8, y + (i % 7 - 3) * 6); g.lineTo(x + 60 + i % 3 * 14, y + (i % 4 - 2) * 9) } g.stroke()
  if (bottom > 0) { const top = H - bottom * (seaOn ? H - 40 : 190), w = (x, k) => top + k * 26 + Math.sin(x * .012 + t * (1.1 - k * .3) + k * 2) * (5 - k); for (let k = 0; k < 3; k++) { g.fillStyle = ['rgba(96,214,196,.75)', 'rgba(34,160,152,.72)', 'rgba(15,112,116,.75)'][k]; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 10; x += 10) g.lineTo(x, w(x, k)); g.lineTo(W, H); g.fill() } g.strokeStyle = 'rgba(240,255,250,.9)'; g.lineWidth = 2.500; g.beginPath(); for (let x = 0; x <= W + 10; x += 10) x ? g.lineTo(x, w(x, 0)) : g.moveTo(x, w(x, 0)); g.stroke() }
}
const light = on => $('seabed').classList.toggle('lit', on)
let flashes = 0
$('light').onclick = () => { const on = !$('seabed').classList.contains('lit'); light(on); flashes++; if (on) pipe('Hob', bottom > .5 ? 'I can see it. I\'m stood outside, girl.' : flashes > 3 ? 'There\'s no ships. I admire the effort.' : 'Somebody\'s lit it. In a desert.') }
function bringSea(who) { if (seaOn) return; seaOn = true; if (!broken) flood(); for (const s of steps) s.on = true; bottom = Math.max(bottom, .01); $('seabed').classList.add('full'); light(true); clip('play/audio/sea.mp3', .5); pipe(who, 'It came back. All of it.', 5000) }
$('jar').onclick = () => { if ($('jar').classList.contains('gone')) return pipe('Tamsin', 'It\'s empty. It was only one jar.'); $('jar').classList.add('gone'); bringSea('Tamsin'); $('seabed').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}) }
let typed = ''; addEventListener('keydown', e => { if (e.key.length !== 1) return; typed = (typed + e.key.toLowerCase()).slice(-6); if (typed.endsWith('sea')) bringSea('Hob'); if (typed.endsWith('goat')) { clip('play/audio/goat.mp3', .7); steps.forEach(s => { s.pet = 'goat' }); pipe('Tamsin', 'Biscuit. No. All of you, no.') } })

// ---- The clock ----
function tick(t) {
  requestAnimationFrame(tick); if (document.hidden) return; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; const T = t / 1000
  steps.forEach((s, i) => {
    s.spread ??= 0; s.rush ??= 0; s.over ??= 0
    if (s.on) {
      // Wait at the edge of the window, so nobody misses it.
      const r = s.el.getBoundingClientRect(), near = r.top < innerHeight * .92; if (near || calm) { const k = calm ? 9 : 1; s.spread = Math.min(1, s.spread + dt * .55 * k); s.fill = Math.min(1, s.fill + dt * .30 * k * (.4 + s.spread)); s.rush = s.fill < 1 ? Math.min(1, s.rush + dt * 2) : Math.max(0, s.rush - dt * .35) }
      if (s.fill > .75) { s.over = Math.min(1, s.over + dt); s.floor?.classList.add('wet'); if (steps[i + 1]) steps[i + 1].on = true; else if (near || calm) bottom = Math.min(1, bottom + dt * .16) }
    }
    draw(s, T, dt)
  })
  if (seaOn) bottom = Math.min(1, bottom + dt * .2); if (bottom > .8 && !sea.lit) { sea.lit = true; light(true); $('seabed').classList.add('full') } sea(T)
}
requestAnimationFrame(tick)
fetch('release.json').then(r => r.ok ? r.json() : null).then(r => { if (r?.upgradeCount) $('n-up').textContent = r.upgradeCount }).catch(() => {})
dam().catch(e => console.warn('The live dam needs WebGL 2.', e.message))
$('live').setAttribute('aria-hidden', 'true')
