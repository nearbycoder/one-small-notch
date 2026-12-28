// Runs the shipping wasm in Node, through the same calls the page makes.
import {readFileSync} from 'node:fs'
import {Sim} from '../docs/play/js/sim.js'
import {constants as C, abi} from '../docs/play/js/layout.js'
const wasm = await WebAssembly.compile(readFileSync(process.env.WASM || new URL('../docs/play/game.wasm', import.meta.url)))
export {C, abi}
export async function game(seed = 7) {
  const s = new Sim((await WebAssembly.instantiate(wasm, {})).exports)
  s.fresh(seed)
  return s
}
export const SAY = Object.fromEntries(Object.entries(C).filter(([k]) => k.startsWith('SAY_')).map(([k, v]) => [v, k.slice(4)]))
/** Drag a notch across the dam of spring `s` at column x, `passes` times. */
export function notch(sim, s, x, passes = 1, from = -8, to = 8) {
  const y = sim.call('crest', s, x)
  if (y < 0) return false
  for (let p = 0; p < passes; p++) {
    for (let t = 0; t <= 12; t++) sim.step(0, true, x, y + from + (to - from) * t / 12)
    sim.step(0, false, x, y)
  }
  return true
}
export function news(sim, since) {
  const out = []
  for (let i = Math.max(since, sim.w.serial - 64); i < sim.w.serial; i++) { const s = sim.w.signals[i % 64]; out.push({kind: SAY[s.kind], which: s.which, x: s.x, y: s.y, value: s.value}) }
  return out
}
