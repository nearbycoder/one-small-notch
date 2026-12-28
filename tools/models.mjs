// Sculpts every character and animal and writes docs/play/models/cast.bin.
import {writeFileSync} from 'node:fs'
import {pack} from './models/sdf.mjs'
import {tamsin, spade} from './models/people.mjs'
import {goat, tub, drake, hen, beaver, boulder, pod, keepsake} from './models/beasts.mjs'
const all = {tamsin, spade, goat, tub, drake, hen, beaver, boulder, pod, keepsake}, out = {}
for (const [name, make] of Object.entries(all)) {
  const t = Date.now()
  out[name] = make()
  console.log(name.padEnd(10), out[name].mesh.verts.length, 'points', out[name].mesh.index.length / 3, 'faces', Date.now() - t + ' ms')
}
const bin = pack(out)
writeFileSync('docs/play/models/cast.bin', bin)
console.log('cast.bin', bin.length)
