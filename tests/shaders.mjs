// GLSL leaves some sums undefined and only some drivers show it. This reads
// every shader and refuses the ones that could meet a bad number.
import {readFileSync, readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {suite} from './lib.mjs'
import assert from 'node:assert/strict'
const dir = fileURLToPath(new URL('../docs/play/js/view/', import.meta.url)), src = Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(dir + f, 'utf8')]))
/** Every call of a bare GLSL function, with its arguments split at the top level. */
function* calls(name) {
  for (const [file, s] of Object.entries(src)) for (const m of s.matchAll(new RegExp(`(?<![\\w.])${name}\\(`, 'g'))) {
    const args = ['']; let d = 1, i = m.index + m[0].length; for (; d; i++) { const c = s[i]; if (c === '(') d++; else if (c === ')') d--; if (!d) break; if (c === ',' && d === 1) args.push(''); else args[args.length - 1] += c }
    yield {file, line: s.slice(0, m.index).split('\n').length, args, text: s.slice(m.index, i + 1)}
  }
}
const none = (name, ok) => { let n = 0; for (const c of calls(name)) { assert.ok(ok(c.args, c), `${c.file}:${c.line} ${c.text}`); n++ } return n + ' looked at' }
await suite('shaders', {
  'pow never meets a negative base': () => none('pow', ([b]) => b.startsWith('max(b,')),
  'normalize never meets nothing': () => none('normalize', () => false),
  'sqrt never meets a negative': () => none('sqrt', ([a]) => /^max\(|^1\.\+(\w+)\*\1$|^\(float\(i\)\+\.5\)\/9\.$|^cube/.test(a)),
  'no logs, and no angles out of range': () => { for (const f of ['log', 'log2', 'acos', 'asin']) none(f, () => false) },
  'smoothstep edges go up': () => none('smoothstep', ([a, b]) => { const p = parseFloat(a), q = parseFloat(b), plain = /^-?[\d.]+$/; if (plain.test(a) && plain.test(b)) return p < q; const at = x => [0, .5, 1].map(v => Function('r', 't', 'q', 'fo', 'a', 'return ' + x.replaceAll('t.a', 't').replace(/(\d)\.(?!\d)/g, '$1'))(v, v, v, v, v)); return at(a).every((v, i) => v < at(b)[i]) }),
  'every shader reads its textures at full precision'() {
    const head = src['glsl.js'].match(/export const HEAD = `([^`]*)`/)[1]; for (const k of ['float', 'int', 'sampler2D', 'sampler2DShadow']) assert.ok(head.includes(`precision highp ${k};`), k + ' has no precision')
    let n = 0; for (const [f, s] of Object.entries(src)) { for (const m of s.matchAll(/fragmentShader:\s*(\S+)/g)) { assert.equal(m[1], 'HEAD', `${f} has a shader without the shared header`); n++ } assert.ok(!/lowp|mediump/.test(s), f + ' lowers precision') } return n + ' shaders'
  },
})
