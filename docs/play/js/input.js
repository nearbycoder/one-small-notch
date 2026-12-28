// Four ways to hold the same spade. Whatever the player touches last decides
// which hints are shown and whether the spade follows a pointer or a stick.
import {pick} from './camera.js'
import {prefs} from './save.js'
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export class Input {
  constructor(app, canvas) {
    this.app = app; this.c = canvas; this.kind = matchMedia('(pointer:coarse)').matches ? 'touch' : 'mouse'; this.pts = new Map(); this.keys = new Set(); this.mode = null; this.pad = {}; this.steer = false; this.rep = 0
    canvas.addEventListener('pointerdown', e => this.down(e)); canvas.addEventListener('pointermove', e => this.move(e))
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, e => this.up(e, k))
    canvas.addEventListener('contextmenu', e => e.preventDefault())
    canvas.addEventListener('wheel', e => { e.preventDefault(); app.view.cam.zoom(Math.exp(clamp(e.deltaY, -160, 160) * .0011)) }, {passive: false})
    addEventListener('keydown', e => this.key(e)); addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'Space' || e.code === 'Enter') this.dig(false, 'key') })
    addEventListener('blur', () => this.release())
  }
  release() { this.keys.clear(); this.pts.clear(); this.mode = null; const h = this.app.hand; if (h) h.down = false; this.latched = false; this.holding = false }
  at(e, live) { const r = this.c.getBoundingClientRect(), v = this.app.view; return pick(v.stage.cam, (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, this.app.sim.w.land, v.reach, live) }
  down(e) {
    const a = this.app; a.gesture(); this.kind = e.pointerType === 'touch' ? 'touch' : 'mouse'; this.steer = false; this.c.focus({preventScroll: true})
    try { this.c.setPointerCapture(e.pointerId) } catch { /* synthetic pointers have nothing to capture */ }
    this.pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); this.far = 0
    if (this.pts.size === 2) { a.hand.down = false; this.mode = 'pinch'; return }
    if (e.button === 1 || e.button === 2) { this.mode = 'pan'; return }
    const p = this.at(e), h = a.hand
    this.start = p; this.hot = a.aimed(e.clientX, e.clientY) ?? a.touchable(p)
    h.x = p.x; h.y = p.y; h.live = true
    if (this.hot != null && h.tool !== 0 || this.hot != null && a.sim.w.rigs[this.hot].kind !== 4 && a.sim.w.rigs[this.hot].kind) { this.mode = 'tap'; return }
    if (!p.miss && a.diggable(p)) { if (prefs.all.latch) { this.latched = !this.latched; h.down = this.latched; this.mode = 'latch' } else { this.mode = 'dig'; h.down = true } }
    else if (!p.miss && h.tool === 0 && a.nearDam(p) && !prefs.all.latch) this.mode = 'sweep'
    else { this.mode = 'pan'; a.refused(p) }
  }
  move(e) {
    const a = this.app, p = this.pts.get(e.pointerId), h = a.hand
    if (!p) { if (e.pointerType !== 'touch') { this.steer = false; const q = this.at(e); h.x = q.x; h.y = q.y; h.live = !q.miss; h.over = q } return }
    const dx = e.clientX - p.x, dy = e.clientY - p.y, cam = a.view.cam
    if (this.mode === 'pinch' && this.pts.size === 2) {
      const o = [...this.pts].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y), t = Math.atan2(e.clientY - o.y, e.clientX - o.x) - Math.atan2(p.y - o.y, p.x - o.x)
      cam.zoom(d0 / Math.max(20, d1)); cam.turn(clamp(Math.atan2(Math.sin(t), Math.cos(t)), -.2, .2) * -.7); cam.pan(dx / 2, dy / 2)
    } else if (this.mode === 'pan' || this.mode === 'tap') { this.far += Math.hypot(dx, dy); if (this.far > 6) { this.mode = 'pan'; if (e.shiftKey) cam.turn(dx * .004, dy * .003); else cam.pan(dx, dy) } }
    else if (this.mode === 'dig' || this.mode === 'latch') { const q = this.at(e); if (!q.miss) { h.x = q.x; h.y = q.y } }
    else if (this.mode === 'sweep') { this.far += Math.hypot(dx, dy); const q = this.at(e); if (!q.miss) { h.x = q.x; h.y = q.y; h.down = this.far > 5 && a.onDam(q) } }
    p.x = e.clientX; p.y = e.clientY
  }
  up(e, type) {
    if (!this.pts.delete(e.pointerId)) return
    const a = this.app
    if (type === 'pointerup' && this.mode === 'tap' && this.hot != null) a.use(this.hot, e.clientX, e.clientY)
    else if (type === 'pointerup' && (this.mode === 'pan' || this.mode === 'sweep') && this.far <= 6 && e.button === 0) a.tapped(this.start)
    if (this.mode === 'dig' || this.mode === 'sweep') a.hand.down = false
    if (!this.pts.size) this.mode = null; else if (this.mode === 'pinch') this.mode = 'pan', this.far = 99
  }
  dig(on, from) {
    const a = this.app, h = a.hand; this.holding = on && !prefs.all.latch; if (!on) { if (!prefs.all.latch) h.down = false; return }
    this.kind = from; this.steer = true; h.live = true
    const i = a.touchable(h); if (i != null && (h.tool === 2 || a.sim.w.rigs[i].kind && a.sim.w.rigs[i].kind !== 4)) { const [x, y] = a.view.project(a.sim.w.land.lips[i].x, a.sim.w.land.lips[i].y, a.sim.w.land.lips[i].level); a.use(i, x, y); return }
    if (a.diggable(h)) h.down = prefs.all.latch ? !h.down : true; else a.refused(h)
  }
  key(e) {
    const a = this.app, typing = /TEXTAREA|SELECT|INPUT/.test(e.target.tagName); a.gesture()
    if (e.code === 'Escape') { e.preventDefault(); if (a.ui.busy) a.ui.close(); else if (a.playing) a.ui.menu(); return }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return
    const arrow = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.code]
    if (a.ui.busy || a.held) { this.kind = 'key'; if (arrow) { e.preventDefault(); this.focus(...arrow) } if (e.code === 'KeyM' && a.ui.map.sheet) a.ui.close(); if (e.code === 'Tab') this.trap(e); return }
    if (e.target !== this.c && e.target !== document.body && (e.code === 'Space' || e.code === 'Enter')) { this.kind = 'key'; return }
    if (arrow || /^(Key[WASDQE]|Equal|Minus|NumpadAdd|NumpadSubtract|ShiftLeft|ShiftRight)$/.test(e.code)) { if (arrow) { e.preventDefault(); if (e.target !== this.c) this.c.focus({preventScroll: true}); this.kind = 'key'; this.steer = true; a.hand.live = true } this.keys.add(e.code); return }
    if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return }
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); this.dig(true, 'key') }
    else if (e.code === 'KeyM') a.openMap(); else if (/^Digit[1-5]$/.test(e.code)) a.tool(+e.code[5])
    else if (e.code === 'BracketLeft') a.travel(a.sim.w.book.reach - 1); else if (e.code === 'BracketRight') a.travel(a.sim.w.book.reach + 1)
    else if (e.code === 'KeyR') { a.view.cam.home(); a.view.cam.pref = 1 } else if (e.code === 'KeyV') a.lookout()
  }
  trap(e) { const f = this.places(); if (!f.length) return; const i = f.indexOf(document.activeElement), n = e.shiftKey ? i <= 0 ? f.length - 1 : -1 : i === f.length - 1 || i < 0 ? 0 : -1; if (n >= 0) { e.preventDefault(); f[n].focus() } }
  places() { const top = this.app.ui.stack.at(-1)?.sheet || (this.app.held ? document.getElementById('titlebtns') : document.getElementById('hud')); return [...top.querySelectorAll('button:not(:disabled),a[href],input,select,textarea')].filter(n => n.offsetParent && n.tabIndex >= 0) }
  /** Move the focus to whatever lies that way on the screen. */
  focus(dx, dy) {
    const f = this.places(), now = document.activeElement; if (!f.length) return
    if (now?.type === 'range' && dx) { now.value = +now.value + dx * .05; now.dispatchEvent(new Event('input')); return }
    if (!f.includes(now)) { f[0].focus(); return }
    const c = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, [x, y] = c(now); let best = null, low = 1e9
    for (const n of f) { if (n === now) continue; const [a, b] = c(n), u = (a - x) * dx + (b - y) * dy, v = Math.abs((a - x) * dy) + Math.abs((b - y) * dx); if (u < 6) continue; const s = u + v * 2.4; if (s < low) { low = s; best = n } }
    if (best) { best.focus({preventScroll: false}); best.scrollIntoView?.({block: 'nearest', inline: 'nearest'}) }
  }
  update(dt) {
    const a = this.app, k = this.keys, h = a.hand, cam = a.view.cam, on = (...c) => c.some(q => k.has(q))
    let mx = on('ArrowRight') - on('ArrowLeft'), my = on('ArrowDown') - on('ArrowUp'), slow = on('ShiftLeft', 'ShiftRight') ? .3 : 1
    let px = on('KeyD') - on('KeyA'), py = on('KeyS') - on('KeyW'), tz = on('Minus', 'NumpadSubtract') - on('Equal', 'NumpadAdd'), ty = on('KeyE') - on('KeyQ')
    const g = [...(navigator.getGamepads?.() || [])].find(q => q?.connected && q.mapping === 'standard') || [...(navigator.getGamepads?.() || [])].find(q => q?.connected)
    if (g) {
      const b = i => g.buttons[i]?.pressed || g.buttons[i]?.value > .5, ax = i => { const v = g.axes[i] || 0; return Math.abs(v) < .18 ? 0 : (Math.abs(v) - .18) / .82 * Math.sign(v) }, was = this.pad, now = {}; for (let i = 0; i < 17; i++) now[i] = b(i)
      const hit = i => now[i] && !was[i], any = Object.values(now).some(Boolean) || [0, 1, 2, 3].some(i => ax(i))
      if (any) { this.kind = 'pad'; a.gesture() }
      if (a.ui.busy || a.held) {
        const dx = now[15] - now[14] || (Math.abs(ax(0)) > .5 ? Math.sign(ax(0)) : 0), dy = now[13] - now[12] || (Math.abs(ax(1)) > .5 ? Math.sign(ax(1)) : 0)
        if (dx || dy) { if (this.rep <= 0) { this.focus(dx, dx ? 0 : dy); this.rep = this.rep === 0 ? .32 : .13; this.first = false } else this.rep -= dt; if (this.rep <= 0) this.rep = -1 } else this.rep = 0
        if (hit(0)) { const n = document.activeElement; if (n?.type === 'checkbox') n.click(); else if (n?.tagName === 'SELECT') { n.selectedIndex = (n.selectedIndex + 1) % n.length; n.dispatchEvent(new Event('change')) } else if (this.places().includes(n)) n.click(); else this.places()[0]?.focus() }
        if (hit(1) || hit(9)) { if (a.ui.busy) a.ui.close() } if (hit(3) && a.ui.map.sheet) a.ui.close()
        const s = a.ui.stack.at(-1)?.sheet; if (s && ax(3)) { if (a.ui.map.sheet === s) { a.ui.map.view.x -= ax(2) * 700 * dt; a.ui.map.view.y -= ax(3) * 700 * dt; a.ui.map.place() } else s.scrollTop += ax(3) * 700 * dt }
      } else {
        if (ax(0) || ax(1)) { mx = ax(0); my = ax(1); this.steer = true; h.live = true; slow = 1.1 }
        px += ax(2); py += ax(3); tz += now[6] - now[7]
        if (hit(0)) this.dig(true, 'pad'); if (!now[0] && was[0]) this.dig(false, 'pad')
        if (hit(2)) a.cycle(); if (hit(3)) a.openMap(); if (hit(9)) a.ui.menu(); if (hit(4)) a.travel(a.sim.w.book.reach - 1); if (hit(5)) a.travel(a.sim.w.book.reach + 1); if (hit(8)) a.tool(4); if (hit(11)) a.lookout(); if (hit(1)) a.tool(5)
        for (const [i, x, y] of [[12, 0, -1], [13, 0, 1], [14, -1, 0], [15, 1, 0]]) if (hit(i)) a.jump(x, y)
      }
      this.pad = now
    }
    if (a.ui.busy) return
    if (px || py) cam.pan(-px * 620 * dt, -py * 620 * dt)
    if (tz) cam.zoom(Math.exp(tz * dt * 1.2)); if (ty) cam.turn(ty * dt * .9)
    if (this.steer && (mx || my)) {
      // Screen directions, laid on the ground.
      const l = Math.max(1, Math.hypot(mx, my)), c = Math.cos(cam.now.yaw), s = Math.sin(cam.now.yaw), v = (h.down ? 15 : 34) * slow * (.55 + cam.now.dist / 180)
      const X = -mx * c - my * s, Z = mx * s - my * c
      h.x = clamp(h.x - X / l * v * dt, 2, 125); h.y = clamp(h.y + Z / l * v * dt, 2, 202)
    }
    // Pressed a step short of the dam and walked on to it: the spade bites when it gets there.
    if (this.steer && this.holding && !h.down && h.tool !== 2 && (mx || my) && a.diggable(h)) h.down = true
    // Keep the spade in view, but never while the camera is showing us round, or for a spade behind the lens.
    if (this.steer && !(cam.look > 0)) { const [x, y, front] = a.view.project(h.x, h.y, a.view.ground(h.x, h.y)), W = innerWidth, H = innerHeight, m = .2; const ox = x < W * m ? x - W * m : x > W * (1 - m) ? x - W * (1 - m) : 0, oy = y < H * m ? y - H * m : y > H * .74 ? y - H * .74 : 0; if (front && (ox || oy)) cam.pan(-ox * dt * 3, -oy * dt * 3) }
  }
}
