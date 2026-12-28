// Films the shots.  node tools/trailer/film.mjs OUT [--still | --photo] [--shard=0/2] [shot...]
// Writes OUT/<shot>/00000.jpg… and OUT/<shot>.json, a list of every sound the
// game asked for with its time, so the mix can put the same sounds back.
import {chromium, webkit} from 'playwright'
import {mkdirSync, writeFileSync, rmSync} from 'node:fs'
import {serve} from '../serve.mjs'
import {shots as reel, photos} from './shots.mjs'
const [, , out, ...rest] = process.argv, photo = rest.includes('--photo'), shots = photo ? photos : reel, still = rest.includes('--still'), [a, b] = (rest.find(x => x.startsWith('--shard='))?.slice(8) || '0/1').split('/').map(Number), only = rest.filter(x => !x.startsWith('--')), FPS = 60
const [W, H] = still ? [960, 540] : [1920, 1080], {server, addr} = await serve(0)
// DRIVER=vulkan|gl|webkit films with another graphics driver, to compare them with tests/drivers.py.
const driver = process.env.DRIVER || 'vulkan', browser = driver === 'webkit' ? await webkit.launch({executablePath: process.env.WEBKIT || undefined}) : await chromium.launch({channel: 'chromium', args: [`--use-angle=${driver}`, '--enable-gpu', '--ignore-gpu-blocklist', ...driver === 'vulkan' ? ['--enable-features=Vulkan'] : []]})
for (const s of shots.filter((s, i) => i % b === a && (!only.length || only.includes(s.id)))) {
  const pg = await browser.newPage({viewport: {width: W, height: H}}); pg.on('pageerror', e => console.log(s.id, 'ERR', e.message))
  await pg.addInitScript(() => { Math.random = (() => { let r = 7; return () => (r = r * 1664525 + 1013904223 >>> 0) / 2 ** 32 })() })
  await pg.goto(addr + 'play/'); await pg.waitForFunction(() => globalThis.notch?.frame)
  const names = (await import('../../docs/play/js/layout.js')).upgrades.map(u => u.key)
  await pg.evaluate(({names, hud, title, full}) => {
    const g = globalThis.g = notch, $ = i => document.getElementById(i); g.manual = true; g.start(0); $('title').style.display = 'none'; g.setTier('high'); g.sim.w.book.told.fill(0xffffffff); g.queue.length = 0; g.input.kind = 'pad'; g.talk = async () => {}; g.banner = () => {}
    let vt = performance.now(); performance.now = () => vt
    globalThis.go = r => { if (r !== g.sim.w.book.reach) g.sim.call('travel', r); g.view.reach = -1; g.view.survey(g.sim); g.view.cam.reach = r; g.view.cam.home(r, true) }
    globalThis.wait = s => { for (let i = Math.round(s * 60); i > 0; i--) tick() }
    globalThis.own = (...k) => { for (const q of k) { const [n, r] = q.split(':'); if (names.indexOf(n) < 0) throw new Error('no upgrade ' + n); g.sim.w.book.rank[names.indexOf(n)] = +(r || 1) } g.sim.call('stow'); g.sim.wake() }
    globalThis.stand = x => { g.hand.x = x; g.hand.y = g.sim.call('crest', 0, x) - 5; g.hand.live = true; g.input.steer = false }
    const strokes = []; globalThis.dig = (x, secs, n = 1) => { for (let i = 0; i < n; i++) strokes.push({x, secs, t: 0}) }
    globalThis.grow = v => { const w = g.sim.w, L = w.land; for (let r = 0; r < 4; r++) { g.sim.call('travel', r); for (let i = 0; i < 26624; i++) { const p = L.pools[L.pool[i]]; if (L.kind[i] === 0) { L.moist[i] = 1; L.green[i] = v * Math.min(1, .8 + Math.random() * .4); if (p.shape !== 3) L.water[i] = Math.max(0, p.level + .02 - L.ground[i]) } } g.sim.call('stow') } for (let i = 0; i < 160; i++) Object.assign(w.book.plants[i], {kind: 1 + i % 3, reach: i % 4, x: 8 + Math.random() * 112, y: 26 + Math.random() * 160, age: .7 + Math.random() * .3}); g.sim.wake() }
    globalThis.map = () => { g.ui.map.open(); g.ui.map.card.style.display = 'none' }
    globalThis.tick = () => { vt += 1000 / 60; const q = strokes[0]; if (q) { const y = g.sim.call('crest', 0, q.x), u = q.t / q.secs; g.hand.x = q.x; g.hand.live = true; g.hand.y = (q.y ??= y) - 7 + 14 * u; g.hand.down = true; q.t += 1 / 60; if (q.t > q.secs) { strokes.shift(); g.hand.down = false } } g.advance(1 / 60) }
    globalThis.heard = []; const play = g.audio.play.bind(g.audio); globalThis.clock = -1; g.audio.play = (n, v = 1, r = 1, p = 0) => { if (clock >= 0) heard.push([+(clock / 60).toFixed(3), n, v, r, p]); return play(n, v, r, p) }
    globalThis.flows = []
    const css = document.createElement('style'); css.textContent = `#corner,#stair,#tools,#hint,#caption,#mapbtn,#purse{display:none!important}${hud ? '' : '#hud,#pops{display:none!important}'}#loading{display:none!important}`; if (!full) document.head.append(css)
    if (title) { const d = document.createElement('div'); d.innerHTML = '<div style="position:fixed;inset:0;background:radial-gradient(ellipse at 30% 40%,#2a100bb0,#2a100b00 65%);opacity:var(--k,0)"></div><section style="position:fixed;left:7vw;top:15vh;color:#fff4dc;font-family:Federo;opacity:var(--k,0);text-shadow:0 .4vw 0 #7a2c1c,0 1vw 3vw #2a0c0688"><div style="font-size:11vw;line-height:.93">One<br><span style="margin-left:1.2ch;font-size:.78em">Small</span><br>Notch</div><div style="font:700 2vw Sans;margin-top:2.6vh;text-shadow:0 .1vw .5vw #000a">Free in your browser. Bring a spade.</div></section>'; document.body.append(d); globalThis.card = d }
  }, {names, hud: s.hud, title: s.title, full: s.full})
  await pg.evaluate(p => { eval(p); clock = 0 }, s.pre)
  const n = Math.round(s.secs * FPS), dir = `${out}/${s.id}`; rmSync(dir, {recursive: true, force: true}); mkdirSync(dir, {recursive: true}); const t0 = Date.now()
  for (let i = 0, k = 0; i < n; i++) {
    await pg.evaluate(({i, n, s}) => {
      const u = i / (n - 1), e = u * .5 + u * u * (3 - 2 * u) * .5; clock = i; for (const [t, f] of s.at || []) if (Math.round(t * 60) === i) eval(f)
      if (s.cam) { const q = {}; for (const k in s.cam[0]) q[k] = s.cam[0][k] + (s.cam[1][k] - s.cam[0][k]) * e; g.view.cam.film = q }
      if (s.map) { const v = g.ui.map.view, [p, q] = s.map; v.x = p[0] + (q[0] - p[0]) * e; v.y = p[1] + (q[1] - p[1]) * e; v.k = p[2]; g.ui.map.plane.style.transition = 'none'; g.ui.map.place() }
      if (globalThis.card) card.style.setProperty('--k', Math.min(1, Math.max(0, (i / 60 - .5) / 1.1)))
      tick(); g.view.render(); let f = 0; for (const q of g.sim.w.springs) if (q.state === 2) f += q.out; for (let j = 0; j < g.sim.w.land.lip_count; j++) f += g.sim.w.land.lips[j].flow * .12; if (i % 6 === 0) flows.push(+f.toFixed(3))
    }, {i, n, s})
    if (photo ? i === n - 1 : !still || [0, n >> 1, n - 1].includes(i)) await pg.screenshot({path: `${dir}/${String(k++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95})
  }
  writeFileSync(`${out}/${s.id}.json`, JSON.stringify(await pg.evaluate(() => ({heard, flows})))); console.log(s.id, n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's'); await pg.close()
}
await browser.close(); server.close()
