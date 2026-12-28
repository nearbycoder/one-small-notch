// Grandmother's map: every upgrade is a basin, every requirement a channel.
// Buying one lets the water through to whatever comes after it.
import {upgrades, branches} from './layout.js'
import {iconOf, icon, line} from './icons.js'
import {num} from './num.js'
const SX = 132, SY = 138, TOP = 196, NS = 'http://www.w3.org/2000/svg'
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }

/** Where every basin sits, worked out from what needs what. Only what's been
    found takes up room, so the map starts small and spreads. */
function lay(seen) {
  const at = [], heads = []; let x = 0, deep = 0
  branches.forEach((b, k) => {
    const mine = upgrades.map((u, i) => i).filter(i => upgrades[i].branch === k && seen[i]), kids = i => mine.filter(j => upgrades[j].need === i)
    if (!mine.length) { heads.push([x, 74]); return }
    const x0 = x
    if (k === branches.length - 1) { mine.forEach((i, n) => { at[i] = [x + (n % 6) * SX, TOP + Math.floor(n / 6) * SY + (n % 6 & 1 ? 26 : 0)] }); x += Math.min(6, mine.length) * SX; deep = Math.max(deep, 2) } else {
      const walk = (i, d) => { const c = kids(i); let mid; deep = Math.max(deep, d); if (!c.length) { mid = x; x += SX } else { const s = c.map(j => walk(j, d + 1)); mid = (s[0] + s.at(-1)) / 2 } at[i] = [mid, TOP + d * SY + Math.sin(i * 2.3) * 12]; return mid }
      mine.filter(i => !mine.includes(upgrades[i].need)).forEach(i => walk(i, 0))
    }
    // A lone channel still needs room for its name.
    const wide = Math.max(x - x0, 212), push = (wide - (x - x0)) / 2; if (push) mine.forEach(i => { at[i][0] += push })
    x = x0 + wide; heads.push([(x0 + x - SX) / 2, 74]); x += 46
  })
  return {at, heads, w: x, h: TOP + (deep + 1) * SY}
}
let L = lay(upgrades.map(() => 1))
const path = (a, b, seed) => { const j = Math.sin(seed * 5.1) * 26, my = (a[1] + b[1]) / 2; return `M${a[0]} ${a[1]}C${a[0] + j} ${my} ${b[0] - j} ${my - 10} ${b[0]} ${b[1]}` }
// The land under each branch, drawn as terraces: the same channels again, very
// wide, in three shades, so every branch stands on a stair of its own.
const LAND = [['#c98a4a', '#e0ac68', '#edc686'], ['#5f9c97', '#8fbfb2', '#b9d6c1'], ['#b4553a', '#d08058', '#e5a77c'], ['#7f8f3e', '#a5b061', '#c6c98a'], ['#8d6a4c', '#b08c69', '#cfae89'], ['#5e8a4c', '#89ab66', '#b3c78c'], ['#a5734a', '#c49767', '#dcb98a'], ['#a86a2c', '#ca9048', '#e3b574'], ['#6d5a80', '#9583a0', '#bcaebb']]
const DECOR = {
  palm: '<path d="M0 0c-2-14 0-26 5-36M5-36c-9-6-18-4-22 4 8-3 15-3 22-4zM5-36c3-9 12-13 20-8-8 1-14 4-20 8zM5-36c10-2 17 3 17 12-5-6-11-10-17-12zM5-36c-8 2-12 9-10 17 3-7 6-12 10-17z"/>',
  hill: '<path d="M-34 0c8-16 16-26 26-26s14 12 20 26M4-12c5-8 10-12 16-12 9 0 14 12 20 24M-14-20l-5 14M-7-22l-3 12M20-18l-4 12M26-19l-1 10"/>',
  boat: '<path d="M-26-8h52l-8 14h-34zM0-8v-34M3-40l18 26H3zM-3-34l-14 20h14zM-34 12c6-5 11 5 17 0s11 5 17 0 11 5 17 0 11 5 17 0"/>',
  house: '<path d="M-20 0v-20l18-15 20 15V0zM-26-17l24-20 26 20M-6 0v-13h10V0M10-32v-10h6v15"/>',
  worm: '<path d="M-60 4c6-26 26-26 30 0M-18 4c5-22 22-22 27 0M20 4c3-16 6-34 22-36 12-1 16 10 8 14-5 2-9-1-10-4M44-26h.1M-70 9c8-5 14 5 22 0s14 5 22 0 14 5 22 0 14 5 22 0 14 5 22 0"/>',
  rose: '<path d="M0-40l7 33 33 7-33 7-7 33-7-33-33-7 33-7zM0-26a26 26 0 1 1-.1 0"/><text y="-46" text-anchor="middle">DOWN</text>',
}
// What the preview row says for each number an upgrade can move.
const WORDS = {
  dig: ['Spade bite', 1], thrift: ['Small-notch bonus, up to', 'x'], mend: ['Dam mends in', 's'], rate: ['Spring fills', '%', 330], rise: ['Extra dam height', 'm'], all: ['Everything pays', 'x'], soak: ['Wetting ground pays', 'x'], basin: ['Full basins pay', 'x'], white: ['White water pays', 1], wheel: ['Wheels pay', 'x'], works: ['Machines and breakage pay', 'x'],
  rent: ['Meadow rent', 1], still: ['Still water pays', 1], tree: ['Trees pay', 'x'], chain: ['Each link adds', '%'], rich: ['Silted ground pays extra', '%'], window: ['Chain waits', 's'], slots: ['Machines per reach', 0], bucket: ['Bucket holds', 0], pipe: ['Siphon flow', 0], duck: ['Each duck adds', '%'], thirst: ['Ground drinks', '%', .105], drag: ['Drag on water', '%', .05], earth: ['Dam washes out', '%', .34], dry: ['Ground dries', '%', .017], leak: ['Basins leak', '%', .026],
  recall: ['Green kept after the dry', '%'], lesson: ['Memory from the dry', 'x'], away: ['Reaches you\'ve left run at', '%'], hours: ['Away time counts up to', 'h'],
}
const show = (k, v) => { const [, f, base] = WORDS[k]; if (base) return Math.round(v / base * 100) + '%'; return f === 'x' ? '×' + v.toFixed(2).replace(/\.?0+$/, '') : f === '%' ? Math.round(v * 100) + '%' : f === 's' ? v.toFixed(1).replace('.0', '') + ' s' : f === 'h' ? v + ' h' : f === 'm' ? v.toFixed(1) : f === 0 ? Math.round(v) : v.toFixed(2).replace(/\.?0+$/, '') }

export class MapSheet {
  constructor(app) { this.app = app; this.pick = 0; this.view = {x: 0, y: 0, k: 1}; this.nodes = [] }
  open(at) {
    const a = this.app, w = a.sim.w
    const s = this.sheet = el('section', 'sheet'); s.id = 'mapsheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', 'Grandmother\'s map')
    s.append(el('button', 'x', line.x)); s.firstChild.ariaLabel = 'Close the map'; s.firstChild.onclick = () => a.ui.close()
    const head = el('header', '', '<h2>Grandmother\'s map</h2><b></b><span></span>'); head.id = 'maphead'; s.append(head)
    this.purse = head.children[1]; this.mem = head.children[2]
    if (w.book.rank[27] || w.book.rank[37]) { const b = el('button', 'btn', 'Take back the oath'); b.onclick = () => a.ui.ask('Take back the oath?', 'You get back every mark you spent on it and on everything sworn under it.', 'Take it back', () => { a.act('unswear'); this.refresh() }); head.append(b) }
    const body = el('div'); body.id = 'mapbody'; s.append(body)
    const wrap = this.wrap = el('div'); wrap.id = 'mapwrap'; body.append(wrap)
    const card = this.card = el('aside'); card.id = 'mapcard'; card.setAttribute('aria-live', 'polite'); body.append(card)
    const plane = this.plane = el('div'); plane.id = 'mapplane'; wrap.append(plane)
    this.land = document.createElementNS(NS, 'svg'); plane.append(this.land)
    const svg = this.svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', L.w); svg.setAttribute('height', L.h); plane.append(svg)
    this.wet = []; this.dry = []; this.dust = []
    const chan = i => { for (const [arr, col, wd] of [[this.dry, '#6f3f22', 17], [this.dust ||= [], '#d9b27c', 12], [this.wet, '#1f9f98', 9]]) { const p = document.createElementNS(NS, 'path'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', col); p.setAttribute('stroke-width', wd); p.setAttribute('stroke-linecap', 'round'); arr[i] = p } }
    upgrades.forEach((u, i) => { if (u.need < 255 || u.branch < branches.length - 1) chan(i) })
    for (const p of [...this.dry, ...this.dust, ...this.wet]) if (p) svg.append(p)
    this.heads = branches.map((b, k) => { const h = el('div', 'bhead', `<b>${b.name}</b><span>${b.text}</span>`); plane.append(h); return h })
    this.nodes = upgrades.map((u, i) => {
      const n = el('button', 'node', `<span class="bowl"><i></i>${iconOf(u.key)}</span><span class="tag"></span>`)
      n.dataset.id = i
      n.onclick = e => { if (this.moved > 8 || this.lifted && e.detail) return; const again = this.pick === i && this.app.input.kind !== 'mouse'; if (this.pick !== i || this.app.input.kind !== 'touch') this.choose(i); if (again && this.app.input.kind !== 'touch') this.buy() }
      n.ondblclick = () => this.buy()
      n.onfocus = () => { if (this.app.input.kind !== 'touch' && this.app.input.kind !== 'mouse') this.choose(i) }
      plane.append(n); return n
    })
    this.drag()
    a.ui.push(s, () => { this.sheet = null })
    const next = at ?? this.first()
    this.known = ''; this.spread()
    this.view.k = innerWidth < 620 || innerHeight < 480 ? .82 : Math.min(1, Math.max(.86, (this.wrap.clientWidth - 40) / L.w))
    this.choose(next === 255 || next == null ? this.pick : next, true)
    this.refresh()
    this.nodes[this.pick].focus({preventScroll: true})
  }
  /** Where to open: what the goal needs, unless that's a long way off and there are things to buy today at the other end of the map. */
  first() {
    const s = this.app.sim, have = s.w.book.marks, next = s.call('next'); if (next === 255 || s.call('price', next) <= have * 6) return next
    let best = next, low = Infinity; for (let i = 0; i < 79; i++) if (s.call('gate', i) === 0 && s.call('seen', i) === 2) { const c = s.call('price', i); if (c <= have && c < low) { low = c; best = i } }
    return best
  }
  drag() {
    const w = this.wrap, pts = new Map(); this.moved = 0
    w.onpointerdown = e => { this.lifted = false; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) this.moved = 0 }
    w.onpointermove = e => {
      const p = pts.get(e.pointerId); if (!p) return
      const dx = e.clientX - p[0], dy = e.clientY - p[1]
      if (pts.size === 2) { const o = [...pts].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); this.zoom(b / a, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2) }
      this.moved += Math.abs(dx) + Math.abs(dy); this.view.x += dx / pts.size; this.view.y += dy / pts.size; pts.set(e.pointerId, [e.clientX, e.clientY])
      if (this.moved > 8 && !w.hasPointerCapture(e.pointerId)) w.setPointerCapture(e.pointerId)
      this.place()
    }
    w.onpointercancel = e => pts.delete(e.pointerId)
    // A still finger chooses as it lifts. The click that follows is ignored: by then the map may have moved something else under it.
    w.onpointerup = e => { const n = e.pointerType === 'touch' && pts.size === 1 && pts.has(e.pointerId) && this.moved <= 8 && e.target.closest?.('.node'); pts.delete(e.pointerId); if (n && !n.disabled) { this.lifted = true; if (this.pick !== +n.dataset.id) this.choose(+n.dataset.id) } }
    w.onwheel = e => { e.preventDefault(); if (e.ctrlKey || !e.shiftKey && Math.abs(e.deltaX) < 1) this.zoom(Math.exp(-e.deltaY * .0012), e.clientX, e.clientY); else { this.view.x -= e.deltaX || e.deltaY; this.view.y -= e.deltaX ? e.deltaY : 0 } this.place() }
  }
  zoom(f, cx, cy) { const r = this.wrap.getBoundingClientRect(), v = this.view, k = Math.min(1.5, Math.max(.8, v.k * f)), x = cx - r.left, y = cy - r.top; v.x = x - (x - v.x) * k / v.k; v.y = y - (y - v.y) * k / v.k; v.k = k; this.place() }
  place() {
    const v = this.view, W = this.wrap.clientWidth, H = this.wrap.clientHeight
    const lw = L.w * v.k; v.x = lw < W ? Math.min(W - lw + 70, Math.max(70, v.x)) : Math.min(86, Math.max(W - lw + 60, v.x)); v.y = Math.min(Math.max(0, H * .1), Math.max(H * .55 - L.h * v.k, v.y))
    this.plane.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`
  }
  /** Lay the map out again when something new has been found. */
  spread() {
    const seen = upgrades.map((_, i) => this.app.sim.call('seen', i)), key = seen.map(v => v ? 1 : 0).join(''); if (key === this.known) return
    this.known = key; L = lay(seen); this.svg.setAttribute('width', L.w); this.svg.setAttribute('height', L.h)
    upgrades.forEach((u, i) => { if (!seen[i]) return; const [x, y] = L.at[i], n = this.nodes[i]; n.style.left = x + 'px'; n.style.top = y + 'px'; if (this.dry[i]) { const d = path(L.at[u.need] || [L.heads[u.branch][0], 138], L.at[i], i); this.dry[i].setAttribute('d', d); this.dust[i].setAttribute('d', d); this.wet[i].setAttribute('d', d) } })
    this.terrain(seen)
    this.heads.forEach((h, k) => { h.style.left = L.heads[k][0] + 'px'; h.style.top = L.heads[k][1] + 'px' })
  }
  /** Terraces under every branch that's been found, and things to look at. */
  terrain(seen) {
    const el = this.land, out = []; el.setAttribute('width', L.w); el.setAttribute('height', L.h)
    const lines = branches.map((b, k) => upgrades.map((u, i) => { if (u.branch !== k || !seen[i]) return ''; const [x, y] = L.at[i]; const from = L.at[u.need] && seen[u.need] ? L.at[u.need] : k < branches.length - 1 ? [L.heads[k][0], 70] : [x - 1, y]; return path(from, [x, y + 14], i) }).join(''))
    for (const [w, c] of [[206, -1], [198, 0], [160, -1], [154, 1], [122, -1], [117, 2]]) lines.forEach((d, k) => { if (d) out.push(`<path d="${d}" stroke="${c < 0 ? '#5a2f1a' : LAND[k][c]}" stroke-opacity="${c < 0 ? .55 : 1}" stroke-width="${w}"/>`) })
    // Small drawings, wherever the paper is still bare.
    const taken = [...upgrades.keys()].filter(i => seen[i]).map(i => L.at[i]).concat(L.heads.filter((_, k) => lines[k]).map(([x, y]) => [x, y])), names = ['palm', 'hill', 'boat', 'hill', 'palm', 'house', 'palm', 'worm', 'hill'], ink = []; let n = 0
    const put = (name, x, y) => { taken.push([x, y]); ink.push(`<g transform="translate(${x | 0} ${y | 0})">${DECOR[name]}</g>`) }
    const right = Math.max(L.w + 60, 1100), low = Math.max(L.h + 40, 640), clear = (x, y, r = 158) => taken.every(([a, b]) => Math.hypot(a - x, (b - y) * 1.1) > r)
    if (clear(-20, low - 60)) put('rose', -20, low - 60)
    for (let y = 60; y < low; y += 74) for (let x = -20; x < right; x += 92) { const X = x + Math.sin(x * 3.1 + y) * 26, Y = y + Math.cos(x + y * 1.7) * 18; if (clear(X, Y)) put(names[n++ % names.length], X, Y) }
    el.innerHTML = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${out.join('')}</g><g class="ink">${ink.join('')}</g>`
  }
  centre(i, now) { if (!L.at[i]) return; const [x, y] = L.at[i], v = this.view, W = this.wrap.clientWidth, H = this.wrap.clientHeight, px = x * v.k + v.x, py = y * v.k + v.y; if (now || px < 80 || px > W - 80 || py < 70 || py > H - 120) { v.x = L.w * v.k < W ? (W - (L.w - SX - 34) * v.k) / 2 : W / 2 - x * v.k; v.y = L.h * v.k < H ? 0 : H * .46 - y * v.k; this.plane.style.transition = now ? '' : 'transform .3s'; setTimeout(() => { if (this.plane) this.plane.style.transition = '' }, 320); this.place() } }
  choose(i, now) { this.nodes[this.pick]?.setAttribute('aria-pressed', false); this.pick = i; this.nodes[i].setAttribute('aria-pressed', true); this.centre(i, now); this.detail(); if (!now) this.app.audio.play('tap', .4) }
  refresh() {
    if (!this.sheet) return
    const a = this.app, s = a.sim, b = s.w.book, old = 79
    this.purse.textContent = num(b.marks) + ' marks'; this.mem.textContent = b.year ? num(b.memory) + ' memory' : ''
    const lit = new Set()
    upgrades.forEach((u, i) => {
      const n = this.nodes[i], seen = s.call('seen', i), gate = s.call('gate', i), rank = b.rank[i], cost = s.call('price', i), have = i >= old ? b.memory : b.marks
      n.hidden = !seen; if (this.dry[i]) { this.dry[i].style.display = this.dust[i].style.display = seen ? '' : 'none'; this.dry[i].style.opacity = this.dust[i].style.opacity = seen === 1 ? .45 : 1; this.wet[i].style.display = rank ? '' : 'none' }
      if (!seen) return
      lit.add(u.branch)
      const can = gate === 0 && have >= cost && seen === 2
      n.className = 'node' + (seen === 1 ? ' dry' : '') + (rank ? ' own' : '') + (can ? ' can' : '') + (gate === 1 ? ' top' : '') + (gate === 4 ? ' shut' : '')
      n.tabIndex = seen === 2 ? 0 : -1
      n.querySelector('i').style.height = rank / u.top * 100 + '%'
      const t = seen === 1 ? '' : u.name + (gate === 1 ? '' : gate === 4 ? '<small>other oath</small>' : gate === 5 ? '<small>oath</small>' : `<small>${num(cost)}</small>`), tag = n.lastChild
      if (tag.innerHTML !== t) tag.innerHTML = t
      if (seen === 1) n.setAttribute('aria-label', 'Not yet known'); else n.removeAttribute('aria-label')
      n.setAttribute('aria-description', seen === 1 ? '' : `${u.text} ${rank ? 'Owned' + (u.top > 1 ? ` ${rank} of ${u.top}` : '') + '.' : ''} ${gate === 1 ? '' : 'Costs ' + num(cost) + '.'}`)
      n.disabled = seen === 1
    })
    this.heads.forEach((h, k) => { h.hidden = !lit.has(k) })
    this.detail(true)
  }
  detail(quiet) {
    const s = this.app.sim, b = s.w.book, i = this.pick, u = upgrades[i], gate = s.call('gate', i), rank = b.rank[i], cost = s.call('price', i), mem = i >= 79, have = mem ? b.memory : b.marks
    const key = [i, gate, rank, have >= cost].join(); if (quiet && key === this.shown) { const w = this.card.querySelector('.short'); if (w) w.textContent = num(cost - have) + ' to go'; return }
    this.shown = key
    let rows = ''
    if (gate === 0) { const now = s.w.stats, then = s.peek(i); for (const k in WORDS) { const x = now[k], y = then[k]; if (Math.abs(x - y) > 1e-5) rows += `<dt>${WORDS[k][0]}</dt><dd>${show(k, x)} → ${show(k, y)}</dd>` } }
    const why = gate === 1 ? '' : gate === 2 ? `Waits for ${upgrades[u.need].name}` : gate === 5 ? `Opens when you swear the ${u.oath === 1 ? 'Oath of the Torrent' : 'Oath of Patience'}` : gate === 3 ? u.key === 'BOTH' ? 'Waits until the sea is back' : 'Waits for the next reach down' : gate === 4 ? 'The other oath holds this one shut' : ''
    const side = u.oath === 1 ? 'Torrent' : 'Patience', vow = !u.oath || gate === 1 ? '' : /^(TORRENT|PATIENCE)$/.test(u.key) ? 'Opens eleven upgrades and shuts the other oath\'s eleven. You can take it back for what it cost, and every new year you choose again.' : `Only for the ${side} oath.`
    const c = this.card, had = document.activeElement?.id === 'buybtn'
    const kids = upgrades.filter((q, j) => q.need === i && s.call('seen', j) === 2 && !b.rank[j]).map(q => q.name), mine = upgrades.filter((q, j) => q.branch === u.branch && s.call('seen', j)).length, own = upgrades.filter((q, j) => q.branch === u.branch && b.rank[j]).length
    c.innerHTML = `<div class="about"><div class="crest" style="--c:${LAND[u.branch][0]};--d:${LAND[u.branch][2]}"><span class="seal">${iconOf(u.key)}</span><small>${branches[u.branch].name}<br>${own} of ${mine} found</small></div><h3>${u.name}</h3>${u.top > 1 ? `<div class="ranks" role="img" aria-label="${rank} of ${u.top} ranks">${'<i class="on"></i>'.repeat(rank)}${'<i></i>'.repeat(u.top - rank)}</div>` : ''}<p class="what">${u.text}</p>${rows ? `<dl>${rows}</dl>` : ''}${vow ? `<p class="why">${vow}</p>` : ''}${why ? `<p class="why">${why}</p>` : ''}</div>`; const about = c.firstChild
    if (gate === 0) { const can = have >= cost, btn = el('button', 'btn main', `${can ? 'Buy' : 'Needs'} · ${num(cost)} ${mem ? 'memory' : 'marks'}`); btn.id = 'buybtn'; btn.disabled = !can; btn.onclick = () => this.buy(); if (kids.length) about.append(el('p', 'leads', 'Leads to ' + kids.join(', ') + '.')); if (!can) about.append(el('p', 'short', num(cost - have) + ' to go')); c.append(btn); if (had && can) btn.focus() }
    else if (gate === 1) about.append(el('p', 'why', '<span style="color:#0b6468">Yours.</span>'))
    // Only what's written scrolls, never under the button. The keyboard can reach it when it does.
    if (about.scrollHeight > about.clientHeight + 1) about.tabIndex = 0
  }
  buy() {
    const i = this.pick
    if (this.app.act('buy', i)) { const n = this.nodes[i]; this.app.bought(i); this.shown = ''; this.spread(); this.refresh(); n.focus({preventScroll: true}); n.animate([{transform: 'scale(1.25)'}, {transform: 'scale(1)'}], {duration: 350, easing: 'cubic-bezier(.2,2,.4,1)'}) } else this.app.audio.play('clink', .5)
  }
}
