// Saves live in this browser. A save is the game's own records, packed small,
// with a checksum. Nothing leaves the machine unless the player copies it.
import {abi} from './layout.js'
const KEY = 'one-small-notch', N = 26624, F = abi.World.fields
const LAYERS = [['stow_ground', -30, 60], ['stow_water', 0, 6], ['stow_moist', 0, 1], ['stow_green', 0, 1], ['stow_rich', 0, 1]]
const crc = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) } return h >>> 0 }
const pipe = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer())

/** Header, book, stowed flags, then each visited reach's layers at 16 bits. */
export async function pack(sim, when = Date.now()) {
  sim.call('stow')
  const w = sim.w, bs = abi.Book.size, seen = [0, 1, 2, 3].filter(r => w.stowed[r])
  const out = new Uint8Array(24 + bs + seen.length * LAYERS.length * N * 2), dv = new DataView(out.buffer)
  dv.setUint32(0, 0x4843544f, true); dv.setUint32(4, 1, true); dv.setFloat64(8, when, true); dv.setUint32(16, bs, true); dv.setUint32(20, seen.reduce((a, r) => a | 1 << r, 0), true)
  out.set(new Uint8Array(sim.buffer, w.book.$.base, bs), 24)
  let at = 24 + bs
  for (const r of seen) for (const [k, lo, span] of LAYERS) { const a = w[k]; for (let i = 0; i < N; i++) { dv.setUint16(at, Math.max(0, Math.min(65535, Math.round((a[r * N + i] - lo) / span * 65535))), true); at += 2 } }
  const zip = await pipe(out, new CompressionStream('deflate-raw')), all = new Uint8Array(zip.length + 8), d2 = new DataView(all.buffer)
  d2.setUint32(0, 0x314e534f, true); d2.setUint32(4, crc(zip), true); all.set(zip, 8)
  return all
}
/** Throws with a plain reason if anything about the save is wrong. Never touches the running game until it's sure. */
export async function unpack(sim, all) {
  if (all.length < 40 || new DataView(all.buffer, all.byteOffset).getUint32(0, true) !== 0x314e534f) throw new Error('That isn\'t a One Small Notch save.')
  const zip = all.slice(8); if (crc(zip) !== new DataView(all.buffer, all.byteOffset).getUint32(4, true)) throw new Error('The save is damaged. Part of it may be missing.')
  let raw; try { raw = await pipe(zip, new DecompressionStream('deflate-raw')) } catch { throw new Error('The save is damaged and can\'t be opened.') }
  const dv = new DataView(raw.buffer), bs = dv.getUint32(16, true), mask = dv.getUint32(20, true), seen = [0, 1, 2, 3].filter(r => mask >> r & 1)
  if (dv.getUint32(0, true) !== 0x4843544f || dv.getUint32(4, true) !== 1) throw new Error('This save is from a version of the game this one can\'t read.')
  if (bs !== abi.Book.size || raw.length !== 24 + bs + seen.length * LAYERS.length * N * 2) throw new Error('The save is the wrong size.')
  sim.clear()
  const w = sim.w
  new Uint8Array(sim.buffer, w.book.$.base, bs).set(raw.subarray(24, 24 + bs))
  let at = 24 + bs
  for (const r of seen) { w.stowed[r] = 1; for (const [k, lo, span] of LAYERS) for (let i = 0; i < N; i++) { w[k][r * N + i] = lo + dv.getUint16(at, true) / 65535 * span; at += 2 } }
  if (!sim.wake()) throw new Error('This save is from a version of the game this one can\'t read.')
  return dv.getFloat64(8, true)
}
export const toText = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s) }
export const fromText = t => { try { return Uint8Array.from(atob(t.replace(/\s+/g, '')), c => c.charCodeAt(0)) } catch { throw new Error('That isn\'t a One Small Notch save.') } }

const db = () => new Promise((ok, no) => { const q = indexedDB.open(KEY, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })
const run = async (mode, f) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('s', mode), q = f(t.objectStore('s')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error) }) } finally { d.close() } }
export const store = {
  put: b => run('readwrite', s => { s.put(b, 'save'); return s.count() }),
  // The save before this one, in case the newest was cut short.
  keep: b => run('readwrite', s => s.put(b, 'older')),
  get: k => run('readonly', s => s.get(k || 'save')),
  wipe: () => run('readwrite', s => s.clear()),
}
export const prefs = {
  all: {music: .7, effects: .8, voice: .9, mute: false, captions: true, still: matchMedia('(prefers-reduced-motion: reduce)').matches, tier: 'auto', big: false, latch: false, hints: true, follow: true},
  load() { try { Object.assign(this.all, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { /* private windows may refuse */ } return this.all },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.all)) } catch { /* nothing to do */ } },
}
