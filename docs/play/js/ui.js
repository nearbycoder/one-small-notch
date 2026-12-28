// Everything flat: the purse, the tools, the sheets of paper.
import {upgrades} from './layout.js'
import {icon, line} from './icons.js'
import {num, time} from './num.js'
import {TASKS, ORDER, EACH, REACH, WEATHER, WHO, FINDS} from './story.js'
import {MapSheet} from './map.js'
import {prefs, toText, fromText} from './save.js'
export const $ = id => document.getElementById(id)
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
const RIGS = [null, ['wheel', 'Water wheel', 'Pays while water turns it', 41], ['gate', 'Sluice gate', 'Holds water back until you tap it', 44], ['bucket', 'Tipping bucket', 'Fills, tips, sends a wave on', 45], ['beaver', 'Beavers', 'Dam the lip with sticks. Dig to burst it', 57]]
const set = (n, k, v) => { if (n[k] !== v) n[k] = v }

export class UI {
  constructor(app) {
    this.app = app; this.stack = []; this.map = new MapSheet(app); this.shown = 0; this.pops = []; this.slow = 0
    $('menu').innerHTML = line.menu; $('menu').onclick = () => this.menu()
    $('mute').onclick = () => { prefs.all.mute = !prefs.all.mute; this.applyPrefs() }
    $('look').innerHTML = line.look; $('look').onclick = () => { app.lookout(); $('view').focus({preventScroll: true}) }
    $('mapbtn').onclick = () => this.map.open()
    for (let i = 0; i < 18; i++) { const s = el('span'); s.style.opacity = 0; $('pops').append(s); this.pops.push({s, t: 9}) }
    $('stair').append(...REACH.map((r, i) => { const b = el('button', '', String(i + 1)); b.onclick = () => app.travel(i); return b }))
    this.toolSet = ''
    this.applyPrefs()
  }
  get busy() { return this.stack.length > 0 }
  applyPrefs() {
    const p = prefs.all; prefs.save()
    $('mute').innerHTML = p.mute ? line.off : line.on; $('mute').ariaLabel = p.mute ? 'Turn sound on' : 'Turn sound off'
    document.documentElement.classList.toggle('still', p.still); document.documentElement.style.setProperty('--s', p.big ? 1.18 : 1)
    this.app.audio?.levels(); if (p.mute) this.app.audio?.hush()
    if (this.app.view) { this.app.view.cam.reduced = p.still; this.app.view.cam.auto = p.follow; this.app.setTier(p.tier) }
  }
  // ---- Sheets ----
  push(sheet, off, modal = true) {
    const scrim = modal ? el('div', 'scrim') : null; if (scrim) { scrim.onclick = () => this.close(); $('sheets').append(scrim) }
    // The tap that opens a sheet is followed by the browser's own click at the same spot. Only a press that began on the sheet or the scrim counts.
    for (const e of [scrim, sheet]) if (e) { let began = false; e.addEventListener('pointerdown', () => { began = true }, true); e.addEventListener('click', c => { if (c.detail && !began) { c.stopPropagation(); c.preventDefault() } }, true) }
    $('sheets').append(sheet); this.stack.push({sheet, scrim, off, back: document.activeElement}); this.under(true); this.app.audio.play('map', .5)
    if (modal) sheet.setAttribute('aria-modal', 'true')
    this.app.input.release()
  }
  close() {
    const s = this.stack.pop(); if (!s) return; s.sheet.remove(); s.scrim?.remove(); s.off?.(); this.under(false)
    this.app.audio.play('tap', .5); (s.back?.isConnected && s.back !== document.body ? s.back : $('view')).focus({preventScroll: true}); this.app.save()
  }
  /** A card on top of a card puts the lower one away until it's needed again. */
  under(on) { const s = this.stack.at(on ? -2 : -1); if (s?.sheet.classList.contains('card')) { s.sheet.classList.toggle('under', on); s.scrim?.classList.toggle('under', on) } }
  closeAll() { while (this.stack.length) this.close() }
  card(title, body, buttons = [], opts = {}) {
    const s = el('section', 'sheet card'); s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', title)
    if (!opts.firm) { const x = el('button', 'x', line.x); x.ariaLabel = 'Close'; x.onclick = () => this.close(); s.append(x) }
    s.append(el('h2', '', title)); if (typeof body === 'string') s.insertAdjacentHTML('beforeend', body); else if (body) s.append(...[].concat(body))
    const row = el('div', 'row'); for (const [t, f, cls] of buttons) { const b = f && typeof f === 'string' ? Object.assign(el('a', 'btn ' + (cls || ''), t), {href: f, target: '_blank', rel: 'noopener'}) : el('button', 'btn ' + (cls || ''), t); if (typeof f !== 'string') b.onclick = () => f?.(); row.append(b) }
    if (buttons.length) s.append(row)
    this.push(s, opts.off); (row.querySelector('.main') || row.firstChild || s.querySelector('button'))?.focus({preventScroll: true}); return s
  }
  ask(title, text, yes, f, cls = 'main') { this.card(title, `<p>${text}</p>`, [[yes, () => { this.close(); f() }, cls], ['Not now', () => this.close()]]) }
  menu() {
    const a = this.app, w = a.sim.w, b = w.book
    const rows = [['Back to the water', () => this.close(), 'main'], ['Settings', () => this.settings()], ['How to play', () => this.help()], ['The long record', () => this.record()], ['Saves', () => this.saves()]]
    if (b.year > 0 || a.sim.call('can_dry')) rows.splice(1, 0, ['Let the spring go dry', () => this.dry()])
    if (b.won) rows.splice(1, 0, ['Other valleys', () => this.valleys()])
    if (a.sim.w.mode === 3) rows.splice(1, 0, ['Leave this valley', () => { this.close(); a.leave() }])
    rows.push(['Put the ground back', () => this.ask('Put the ground back?', 'Every channel and bank you have dug in this reach is smoothed over. Your machines and trees stay.', 'Smooth it over', () => a.act('restore'))])
    rows.push(['Credits', () => this.credits()], ['Buy me a coffee', 'https://buymeacoffee.com/nearbycoder'])
    this.card('One Small Notch', `<p>${REACH[b.reach].name}${b.year ? ', year ' + (b.year + 1) : ''}. ${WEATHER[b.weather][0]}.</p>`, rows)
  }
  settings() {
    const p = prefs.all, g = el('div', 'set'), row = (label, input, id) => { const l = el('label', '', label); l.htmlFor = input.id = 'set-' + id; g.append(l, input) }
    for (const k of ['music', 'effects', 'voice']) { const r = Object.assign(el('input'), {type: 'range', min: 0, max: 1, step: .05}); r.value = p[k]; r.oninput = () => { p[k] = +r.value; this.applyPrefs(); if (k === 'effects') this.app.audio.play('dig2', .6) }; row({music: 'Music', effects: 'Water and effects', voice: 'Voices'}[k], r, k) }
    const box = (k, label) => { const r = Object.assign(el('input'), {type: 'checkbox', checked: p[k]}); r.onchange = () => { p[k] = r.checked; this.applyPrefs() }; row(label, r, k) }
    box('mute', 'Mute everything'); box('captions', 'Captions'); box('big', 'Larger text'); box('still', 'Less motion, no shake'); box('follow', 'Camera follows the water'); box('latch', 'Tap once to start digging, again to stop'); box('hints', 'Show hints')
    const s = el('select', '', [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')); s.value = p.tier; s.onchange = () => { p.tier = s.value; this.applyPrefs() }; row('Picture quality', s, 'tier')
    this.card('Settings', g)
  }
  help() {
    this.card('How to play', `<p>Drag the spade across a full dam. Water widens the cut by itself. Where you cut decides where it goes, and a smaller notch pays more.</p>
<p>Dry ground that gets wet, basins that fill, wheels that turn: all of it pays in marks. Each thing the flood sets off is a link in the chain, and every link raises the pay of the next.</p>
<h3>Mouse and touch</h3><div class="keys"><b>Drag the dam</b><span>Dig</span><b>Drag elsewhere</b><span>Look around</span><b>Right drag, two fingers</b><span>Look around, always</span><b>Wheel, pinch</b><span>Closer, further</span><b>Click a machine</b><span>Open it, tip it, burst it</span></div>
<h3>Keyboard</h3><div class="keys"><b>Arrows</b><span>Move the spade. Hold Shift to go slowly</span><b>Space</b><span>Dig, or use what the spade is over</span><b>1 2 3 4</b><span>Spade, barrow, works, valve</span><b>M</b><span>Grandmother's map</span><b>W A S D</b><span>Look around</span><b>Q E, + −</b><span>Turn, zoom</span><b>V</b><span>Look down the whole stair</span><b>R</b><span>Put the camera back</span><b>[ ]</b><span>Go up or down a reach</span><b>Esc</b><span>Menu, close</span></div>
<h3>Gamepad</h3><div class="keys"><b>Left stick</b><span>Move the spade</span><b>A</b><span>Dig, press</span><b>X</b><span>Next tool</span><b>Y</b><span>Map</span><b>B</b><span>Close</span><b>D-pad</b><span>Jump to the next machine</span><b>Right stick, triggers</b><span>Look around, zoom</span><b>LB RB</b><span>Go up or down a reach</span><b>Press right stick</b><span>Look down the whole stair</span></div>`)
  }
  record() {
    const b = this.app.sim.w.book, n = [...b.rank].filter((r, i) => r > 0).length, t = b.task.reduce((x, y) => x + y, 0), finds = FINDS.filter((_, i) => b.finds >> i & 1), stars = b.stars.reduce((x, y) => x + y, 0)
    const parts = [n / 96, t / (EACH * 4), finds.length / 12, b.won ? 1 : 0, stars / 36], pct = Math.floor((parts[0] * .4 + parts[1] * .2 + parts[2] * .1 + parts[3] * .1 + parts[4] * .2) * 100)
    this.card('The long record', `<p><b>${pct}%</b> of everything there is to do.</p><div class="keys"><b>Time dug</b><span>${time(b.clock)}</span><b>Floods</b><span>${num(b.floods)}</span><b>Longest chain</b><span>${b.best_links} in a row</span><b>Best flood</b><span>${num(b.best_pay)} marks</span><b>Earned</b><span>${num(b.life_marks)} marks</span><b>Map</b><span>${n} of 96 basins</span><b>Work for Hob</b><span>${t} of ${EACH * 4}</span><b>Dry years</b><span>${b.year}</span>${b.won ? `<b>Stars</b><span>${stars} of 36</span>` : ''}</div><h3>Found in the mud</h3><p>${finds.length ? finds.map(f => f[0].toUpperCase() + f.slice(1)).join('. ') + '.' : 'Nothing yet.'}</p>`)
  }
  async saves() {
    const a = this.app, ta = el('textarea'); ta.ariaLabel = 'Save text'; const msg = el('p', 'why', ''); msg.setAttribute('role', 'status')
    ta.value = toText(await a.packed())
    this.card('Saves', [el('p', '', 'The game saves itself in this browser. Copy this text somewhere safe to keep a spare, or paste one in to load it.'), ta, msg], [
      ['Copy', async () => { ta.select(); try { await navigator.clipboard.writeText(ta.value) } catch { document.execCommand?.('copy') } msg.textContent = 'Copied.' }, 'main'],
      ['Load this text', async () => { try { await a.load(fromText(ta.value)); this.closeAll(); a.say('Loaded.') } catch (e) { msg.textContent = e.message } }],
      ['Start again', () => this.ask('Start again?', 'This wipes your valley and everything in it. There is no way back unless you kept a copy.', 'Wipe it', () => a.wipe(), 'danger')],
    ])
  }
  dry() {
    const a = this.app, s = a.sim, b = s.w.book, can = s.call('can_dry'), gain = s.call('lesson')
    if (!can) return this.card('Let the spring go dry', `<p>${b.task[0] < 5 ? 'Not yet. Hob has five small jobs for you at the Spring first.' : `The valley hasn\'t learned enough this year. It would leave ${num(gain)} memory behind, and it needs ${num(Math.ceil(Math.max(2, b.memory_total * .3)))}. Earn more marks first.`}</p>`)
    let pick = 0; const list = el('div', 'sky5')
    // The goal's upgrade, nearly paid for: the one thing not to walk away from by accident.
    const want = s.call('wanted'), cost = want < 255 && s.call('gate', want) === 0 ? s.call('price', want) : Infinity, near = b.marks > cost / 2, stays = want === 71 ? ', and siphons stay through a dry year' : ''
    const warn = !near ? [] : [el('p', 'why', b.marks >= cost ? `You can buy <b>${upgrades[want].name}</b> first${stays}.` : `You\'re only <b>${num(cost - b.marks)} marks</b> short of <b>${upgrades[want].name}</b>${stays}.`)]
    if (b.rank[89]) WEATHER.slice(1).forEach(([n, t], i) => { const q = el('button', '', `<b>${n}</b><small>${t}</small>`); q.setAttribute('aria-pressed', false); q.onclick = () => { pick = i + 1; for (const o of list.children) o.setAttribute('aria-pressed', o === q) }; list.append(q) })
    this.card('Let the spring go dry', [el('p', '', `A year passes. The valley remembers, and you get <b>${num(gain)} memory</b> to spend on Old Ways.`), el('p', '', `<b>You lose</b> your marks and everything on the map except Old Ways${b.rank[71] ? ' and Siphons' : ''}. <b>You keep</b> your machines, trees, channels, finds, open reaches, ${Math.round(s.w.stats.recall * 100)}% of the green and <b>${num(s.call('put_by'))} marks</b> to start again with.`), ...warn, ...(b.rank[89] ? [el('h3', '', 'Next year\'s weather'), list] : [el('p', '', 'Next year brings its own weather.')])], [['Let it go dry', () => { this.closeAll(); a.dry(pick) }, 'main'], ['Not yet', () => this.close()]])
  }
  valleys() {
    const a = this.app, b = a.sim.w.book, g = el('div', 'trials')
    a.trials.forEach((t, i) => { const q = el('button', '', `${t.name} <small>par ${t.par}</small> <span class="stars" role="img" aria-label="${b.stars[i]} of 3 stars">${'★'.repeat(b.stars[i])}${'☆'.repeat(3 - b.stars[i])}</span>`); q.onclick = () => { this.closeAll(); a.valley(i) }; g.append(q) })
    this.card('Other valleys', [el('p', '', 'Twelve valleys, one notch each. You get a spade and a barrow; dig what you like before you cut. Par is two stars. Beat it for three. The stairs you know don\'t change.'), g], [['Any valley at all', () => { this.closeAll(); a.valley(99) }], ['Close', () => this.close()]])
  }
  credits() {
    this.card('Credits', `<p>Design, code, writing and direction: Claude, made with nearbycoder for the Idle Hands series.</p><p>The water, the rules and everything that can be counted are written in Blood and compiled to WebAssembly. Drawn with Three.js.</p><p>Voices are synthetic, made with ElevenLabs text to speech from its licensed voice library. Sound effects and the single notes the band plays were generated with ElevenLabs. The score is played live by the game. The portraits and the concept art were generated with OpenAI ImageGen.</p><p>Lettering: Federo and Alegreya Sans, under the SIL Open Font License.</p><p>Code is MIT. Original pictures and sound are CC BY 4.0.</p>`, [['Buy me a coffee', 'https://buymeacoffee.com/nearbycoder', 'main'], ['Source on GitHub', 'https://github.com/nearbycoder/one-small-notch'], ['Close', () => this.close()]])
  }
  rigMenu(i, px, py) {
    this.closeRig(); const a = this.app, w = a.sim.w, r = w.rigs[i], used = w.rigs.filter(q => q.kind).length, full = used >= w.stats.slots, s = el('section', 'sheet'); s.id = 'rigmenu'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', 'Build here')
    const x = el('button', 'x', line.x); x.ariaLabel = 'Close'; x.onclick = () => this.close(); s.append(x, el('h3', '', r.kind ? RIGS[r.kind][1] : 'Build here'), el('small', '', `${used} of ${Math.round(w.stats.slots)} timbers used`))
    for (let k = 1; k < 5; k++) { const [ic, n, t, up] = RIGS[k]; if (!w.book.rank[up] || r.kind === k) continue; const b = el('button', 'pick', icon(ic) + `<b>${n}</b><small>${t}</small>`); b.disabled = !r.kind && full; b.onclick = () => { if (a.act('place', i, k)) { a.audio.play('mend', .7); this.close() } }; s.append(b) }
    if (r.kind) { const b = el('button', 'pick', icon('spade') + '<b>Take it away</b><small>The timber goes back on the pile</small>'); b.onclick = () => { a.act('place', i, 0); this.close() }; s.append(b) }
    if (!r.kind && full) s.append(el('small', '', 'No timber left. Buy Carpentry, or take a machine down.'))
    this.push(s, null, true); const W = s.offsetWidth, H = s.offsetHeight; s.style.left = Math.max(8, Math.min(innerWidth - W - 8, px - W / 2)) + 'px'; s.style.top = Math.max(8, Math.min(innerHeight - H - 8, py - H - 20 < 8 ? py + 24 : py - H - 20)) + 'px'
    ;(s.querySelector('.pick:not(:disabled)') || x).focus({preventScroll: true})
  }
  closeRig() { if (this.stack.at(-1)?.sheet.id === 'rigmenu') this.close() }
  // ---- The HUD ----
  pop(x, y, h, text, big) { const p = this.pops.reduce((a, b) => b.t > a.t ? b : a); p.t = 0; p.x = x; p.y = y; p.h = h; p.reach = this.app.view.reach; p.s.textContent = text; p.s.className = big ? 'big' : '' }
  receipt(f, extra) { const r = $('receipt'); r.innerHTML = `<b>+${num(f.pay)}</b>${f.links ? `${f.links} in a row${f.basins ? `, ${f.basins} ${f.basins === 1 ? 'basin' : 'basins'}` : ''}` : 'One small notch'}${extra ? ` <em>${extra}</em>` : ''}`; r.classList.add('on'); clearTimeout(this.rt); this.rt = setTimeout(() => r.classList.remove('on'), 3800) }
  hit() { const m = $('mult'); m.classList.remove('hit'); void m.offsetWidth; m.classList.add('hit') }
  hint(t) { if (!prefs.all.hints) t = ''; const h = $('hint'); if (t) set(h, 'textContent', t); h.classList.toggle('on', !!t) }
  caption(who, text) { const c = $('caption'); c.hidden = !who || !prefs.all.captions; if (who) { c.className = who; c.children[0].textContent = WHO[who]; c.children[1].textContent = text } }
  update(dt) {
    const a = this.app, s = a.sim, w = s.w, b = w.book, v = a.view
    for (const p of this.pops) if (p.t < 1.4) { p.t += dt; const [x, y, ok] = v.project(p.x, p.y, p.h + 1 + p.t * 2.2); p.s.style.opacity = ok && p.reach === v.reach ? Math.min(1, (1.4 - p.t) * 2.5) : 0; p.s.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-50%) scale(${p.t < .12 ? .6 + p.t * 4 : 1.08 - Math.min(.08, (p.t - .12))})` }
    this.shown += (b.marks - this.shown) * Math.min(1, dt * 9); if (Math.abs(b.marks - this.shown) < .6) this.shown = b.marks
    set($('count'), 'textContent', num(this.shown))
    const f = w.flood, on = f.on && f.links > 0 && w.mode !== 1 && !$('receipt').classList.contains('on'); $('flood').classList.toggle('on', !!on)
    if (on) { set($('mult'), 'textContent', '×' + s.call('mult').toFixed(1)); set($('links').firstChild, 'textContent', String(f.links)); set($('paid'), 'textContent', '+' + num(f.pay)) }
    if (f.on && f.links) $('receipt').classList.remove('on')
    if ((this.slow -= dt) > 0) return
    this.slow = .2
    // Task
    const r = b.reach, t = b.task[r], k = r * EACH + t, task = $('task'); task.hidden = w.mode !== 0
    if (t < EACH) { set($('taskname'), 'textContent', TASKS[ORDER[k]][0]); const want = ORDER[k] < 28 || ORDER[k] > 29 ? s.call('wanted') : 255; set($('taskhow'), 'textContent', want < 255 ? `First get ${upgrades[want].name} from the map` : TASKS[ORDER[k]][1]); const p = Math.min(100, b.task_have[r] / a.need[k] * 100); $('taskbar').firstChild.style.width = p + '%'; $('taskbar').ariaValueNow = Math.round(p); $('taskbar').hidden = false }
    else { const next = [...b.task].findIndex((q, i) => i < b.opened && q < EACH), end = b.task[3] >= EACH && !b.won; set($('taskname'), 'textContent', end ? 'Come home' : next < 0 ? 'The stair is yours' : 'Done here'); set($('taskhow'), 'textContent', end ? (r === 0 ? 'Cut the great bank, where the house stands' : 'Go back up to the Spring') : next < 0 ? 'There are other valleys in the menu' : `Hob is waiting at ${REACH[next].name}`); $('taskbar').hidden = true }
    if (w.mode === 3) { task.hidden = false; set($('taskname'), 'textContent', a.trial < 12 ? a.trials[a.trial].name : 'Any valley at all'); set($('taskhow'), 'textContent', a.trial < 12 ? `One notch. Beat ${a.trials[a.trial].par} basins` : 'Cut wherever you like'); $('taskbar').hidden = true }
    // Map button
    const nx = s.call('next'), mb = $('mapbtn'); let can = 0; for (let i = 0; i < 96; i++) if (s.call('gate', i) === 0 && s.call('seen', i) === 2 && (i >= 79 ? b.memory : b.marks) >= s.call('price', i)) can++
    mb.hidden = w.mode !== 0 || b.life_marks < 5; $('badge').hidden = !can; set($('badge'), 'textContent', String(can)); mb.classList.toggle('ready', can > 0); set(mb.querySelector('.unseen'), 'textContent', `Open Grandmother's map. ${can ? can + ' you can buy.' : ''}`)
    if (nx < 255) { const c = s.call('price', nx); mb.querySelector('.ring').style.setProperty('--p', Math.min(100, b.marks / c * 100) + '%'); set($('next').children[1], 'textContent', upgrades[nx].name); set($('next').children[2], 'textContent', b.marks >= c ? 'Ready' : num(c - b.marks) + ' to go') } $('next').hidden = nx === 255
    this.map.refresh()
    // Stair
    const st = $('stair'); st.hidden = b.opened < 2 || w.mode !== 0; [...st.children].forEach((q, i) => { q.disabled = i >= b.opened; q.className = i === r ? 'on' : i < b.opened && b.task[i] === 0 ? 'new' : ''; q.ariaLabel = i < b.opened ? `${i + 1}. Go to ${REACH[i].name}` : i + 1 + '. Not open yet'; if (i === r) q.setAttribute('aria-current', 'true'); else q.removeAttribute('aria-current') })
    // Tools
    const have = [['spade', 'Spade', 1], a.knows(2) && ['barrow', 'Barrow', 2], a.pegs() && ['works', 'Works', 3], b.rank[19] && w.mode === 0 && ['pipe', 'Valve', 4], b.rank[9] && w.mode === 0 && ['notch', 'Close', 5]].filter(Boolean), key = have.map(h => h[2]).join()
    const bar = $('tools'); bar.hidden = have.length < 2 || w.mode !== 0 && w.mode !== 3
    if (key !== this.toolSet) { this.toolSet = key; bar.replaceChildren(...have.map(([ic, n, id]) => { const q = el('button', 'tool', `<i class="fill"></i>${icon(ic)}<small>${n}</small>`); q.dataset.t = id; q.ariaLabel = n + (id === 4 ? ', fill the springs now' : id === 5 ? ' the dam and keep what\'s left' : ''); q.onclick = () => a.tool(id); return q })) }
    for (const q of bar.children) { const id = +q.dataset.t; q.classList.toggle('on', a.hand.tool === id - 1 && id < 4); if (id < 4) q.setAttribute('aria-pressed', a.hand.tool === id - 1); if (id === 4) q.firstChild.style.setProperty('--p', w.valve / 40 * 100 + '%'); if (id === 5) q.disabled = !w.springs.some(z => z.state === 2 && z.timer > 1.5), q.style.opacity = q.disabled ? .45 : 1; if (id === 2 && !b.rank[65]) q.firstChild.style.setProperty('--p', 100 - b.barrow / 90 * 100 + '%') }
  }
}
