// Reads the @repr(C) records in src/*.blood and writes the byte layout the
// browser uses to look at the game's memory. The host never guesses a value.
import {readFileSync, writeFileSync, readdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const source = readdirSync('src').filter(f => f.endsWith('.blood') && !f.endsWith('_tests.blood'))
  .map(f => readFileSync('src/' + f, 'utf8')).join('\n')
const constants = Object.fromEntries([...source.matchAll(/^pub const (\w+): (?:u64|u32|u8|f32|f64) = ([-0-9._]+)$/gm)]
  .map(([, k, v]) => [k, Number(v.replaceAll('_', ''))]))
const kinds = {f32: [4, 4], u32: [4, 4], f64: [8, 8], u64: [8, 8], u8: [1, 1]}
const abi = {}
const pending = [...source.matchAll(/@repr\(C\).*\npub struct (\w+) \{([^]*?)\n\}/g)].map(m => [m[1], m[2]])
const up = (n, a) => Math.ceil(n / a) * a
while (pending.length) {
  const before = pending.length
  for (let k = pending.length - 1; k >= 0; k--) {
    const [name, body] = pending[k]
    const rows = body.split('\n').map(l => l.split('//')[0].trim()).filter(Boolean).map(l => {
      const m = l.match(/^(\w+): (?:\[(\w+); (\w+)\]|(\w+)) = /)
      assert(m, 'Unreadable field in ' + name + ': ' + l)
      return [m[1], m[2] || m[4], m[2] ? Number(m[3]) || constants[m[3]] : 0]
    })
    if (rows.some(r => !kinds[r[1]])) continue
    let at = 0, align = 1
    const fields = {}
    for (const [f, t, n] of rows) {
      const [size, a] = kinds[t]
      at = up(at, a)
      align = Math.max(align, a)
      fields[f] = [t, at, n]
      at += size * (n || 1)
    }
    kinds[name] = [up(at, align), align]
    abi[name] = {size: up(at, align), fields}
    pending.splice(k, 1)
  }
  assert(pending.length < before, 'Unresolved records: ' + pending.map(p => p[0]))
}
const wasm = await WebAssembly.compile(readFileSync(process.argv[2]))
assert.deepEqual(WebAssembly.Module.imports(wasm), [], 'The game must be freestanding')
const {exports: e} = await WebAssembly.instantiate(wasm)
e.__wasm_call_ctors?.()
assert.equal(e.game_size(), abi.World.size, 'C layout mismatch')
// Upgrades: numbering, names, words and the shape of the tree.
const upText = readFileSync('src/upgrades.blood', 'utf8'), upgrades = [], branches = []
for (const line of upText.split('\n')) {
  let m
  if (m = line.match(/^\/\/ Branch ([^|]+)\|(.+)$/)) branches.push({name: m[1].trim(), text: m[2].trim(), from: upgrades.length})
  else if (m = line.match(/^\/\/\/ ([^|]+) \| (.+)$/)) upgrades.push({name: m[1], text: m[2], branch: branches.length - 1})
  else if ((m = line.match(/^pub const (\w+): u64 = (\d+)$/)) && upgrades.length && !upgrades.at(-1).key) { assert.equal(+m[2], upgrades.length - 1, 'Upgrade numbering slipped at ' + m[1]); upgrades.at(-1).key = m[1] }
}
const cards = [...upText.matchAll(/^    Card \{ (.+?) \},?$/gm)].map(m => Object.fromEntries(m[1].split(', ').map(q => { const [k, v] = q.split(': '); return [k, Number(v)] })))
assert.equal(cards.length, upgrades.length)
assert.equal(upgrades.length, constants.UPGRADES)
upgrades.forEach((u, i) => Object.assign(u, {top: cards[i].top || 1, need: cards[i].need ?? 255, reach: cards[i].reach || 0, oath: cards[i].oath || 0}))
const tasks = [...readFileSync('src/tasks.blood', 'utf8').matchAll(/Task \{ goal: (\d+), need: ([\d.]+), pay/g)].map(m => +m[2])
assert.equal(tasks.length, 36)
const out = ['// Written by tools/bindings.mjs from the Blood sources. Do not edit.']
for (const [k, v] of Object.entries({abi, constants, upgrades, branches, tasks})) out.push('export const ' + k + ' = ' + JSON.stringify(v))
writeFileSync('docs/play/js/layout.js', out.join('\n') + '\n')
console.log(upgrades.length, 'upgrades in', branches.length, 'branches.')
console.log('World is', abi.World.size, 'bytes. No host imports.')
