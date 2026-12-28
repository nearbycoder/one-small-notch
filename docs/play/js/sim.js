// A window onto the game's memory. Every number the page shows is read from
// the Blood records through the layout in layout.js. Nothing is worked out here.
import {abi} from './layout.js'

const VIEW = {f32: Float32Array, f64: Float64Array, u32: Uint32Array, u8: Uint8Array}
const READ = {f32: 'getFloat32', f64: 'getFloat64', u32: 'getUint32', u8: 'getUint8'}
const WRITE = {f32: 'setFloat32', f64: 'setFloat64', u32: 'setUint32', u8: 'setUint8'}

export function record(name, buffer, base) {
  const out = {}
  const dv = new DataView(buffer)
  for (const [key, [type, at, count]] of Object.entries(abi[name].fields)) {
    const p = base + at
    if (VIEW[type]) {
      if (count) out[key] = new VIEW[type](buffer, p, count)
      else Object.defineProperty(out, key, {enumerable: true, get: () => dv[READ[type]](p, true), set: v => dv[WRITE[type]](p, v, true)})
    } else if (count) {
      out[key] = Array.from({length: count}, (_, i) => record(type, buffer, p + i * abi[type].size))
    } else out[key] = record(type, buffer, p)
  }
  Object.defineProperty(out, '$', {value: {base, size: abi[name].size, name}})
  return out
}

export class Sim {
  constructor(exports) {
    this.e = exports
    exports.__wasm_call_ctors?.()
    this.ptr = exports.blood_alloc(abi.World.size, 16) >>> 0
    this.peekPtr = exports.blood_alloc(abi.Stats.size, 16) >>> 0
    this.bind()
    this.clear()
  }
  static async load(url) {
    const res = await fetch(url)
    if (!res.ok) throw new Error('The game file did not arrive (' + res.status + ').')
    const {instance} = await WebAssembly.instantiate(await res.arrayBuffer(), {})
    return new Sim(instance.exports)
  }
  bind() {
    this.buffer = this.e.memory.buffer
    this.w = record('World', this.buffer, this.ptr)
    this.next = record('Stats', this.buffer, this.peekPtr)
  }
  /** A second world in the same memory, for looking at things without touching the game. */
  scout() {
    const s = Object.create(Sim.prototype)
    s.e = this.e
    s.ptr = this.e.blood_alloc(abi.World.size, 16) >>> 0
    s.peekPtr = this.peekPtr
    s.bind()
    if (this.buffer !== this.e.memory.buffer) this.bind()
    return s
  }
  copyTo(other) { new Uint8Array(this.buffer).copyWithin(other.ptr, this.ptr, this.ptr + abi.World.size) }
  clear() { new Uint8Array(this.buffer, this.ptr, abi.World.size).fill(0) }
  fresh(seed) { this.clear(); this.e.game_new(this.ptr, seed >>> 0) }
  wake() { return this.e.game_wake(this.ptr) === 1 }
  step(tool, down, x, y) { this.e.game_step(this.ptr, tool, down ? 1 : 0, x, y) }
  call(name, ...a) { return this.e['game_' + name](this.ptr, ...a) }
  peek(id) { this.e.game_peek(this.ptr, id, this.peekPtr); return this.next }
}
