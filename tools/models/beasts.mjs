import {Sculpt, ball, egg, limb, box, ring, smin, smax, mix, FUR, EYE, WOOD, METAL, PLAIN, STONE, LEATHER} from './sdf.mjs'
const WHITE = [.76, .69, .58], PINK = [.62, .29, .23]

// Biscuit faces +z.
const GOAT = {
  body: [null, [0, .50, 0]], neck: ['body', [0, .60, .26]], head: ['neck', [0, .80, .36]],
  fl: ['body', [.095, .44, .20]], fr: ['body', [-.095, .44, .20]], bl: ['body', [.10, .44, -.22]], br: ['body', [-.10, .44, -.22]], tail: ['body', [0, .60, -.33]],
}
export function goat() {
  const s = new Sculpt(Object.keys(GOAT)), wool = {finish: FUR, skin: 'wool'}
  const coat = p => { const d = Math.max(0, .42 - p[1]) * .5; return WHITE.map((v, i) => v * (1 - d * [.5, .7, .9][i]) * (.94 + .06 * Math.sin(p[0] * 90) * Math.sin(p[2] * 80 + p[1] * 60))) }
  s.add(egg([0, .515, -.02], [.165, .170, .31]), coat, {...wool, bone: 'body'})
  s.add(egg([0, .49, -.10], [.178, .165, .20]), coat, {...wool, bone: 'body', k: .08})
  s.add(limb([0, .57, .20], [0, .77, .33], .118, .078), coat, {...wool, bone: 'neck', k: .09})
  s.add(egg([0, .835, .375], [.080, .083, .092]), coat, {...wool, bone: 'head', k: .05})
  s.add(limb([0, .815, .43], [0, .765, .515], .062, .046), coat, {...wool, bone: 'head', k: .04})
  s.add(egg([0, .758, .545], [.040, .028, .022]), PINK, {bone: 'head', finish: FUR})
  s.add(limb([0, .735, .50], [.004, .625, .485], .024, .007), coat, {bone: 'head', finish: FUR})
  for (const x of [1, -1]) {
    s.add(egg([x * .125, .850, .355], [.062, .022, .032], [0, 0, x * .35]), PINK, {bone: 'head', finish: FUR})
    s.add(egg([x * .060, .855, .430], [.021, .023, .020]), [.62, .42, .10], {bone: 'head', finish: EYE})
    s.add(box([x * .066, .855, .447], [.013, .005, .006], .003), [.01, .01, .01], {bone: 'head', finish: EYE})
    s.add(limb([x * .020, .885, .466], [x * .085, .892, .425], .010, .007), WHITE.map(v => v * .55), {bone: 'head', finish: FUR})
    for (let i = 0; i < 7; i++) { const t = i / 6, a = t * 2.3; s.add(ball([x * (.036 + t * .055), .905 + Math.sin(a) * .105, .350 - (1 - Math.cos(a)) * .105], .026 - t * .014), [.20, .125, .065].map(v => v * (i & 1 ? .8 : 1.15)), {bone: 'head', skin: 'horn' + x, k: .02, finish: LEATHER}) }
    for (const [z, b] of [[.20, x > 0 ? 'fl' : 'fr'], [-.22, x > 0 ? 'bl' : 'br']]) {
      s.add(limb([x * .095, .43, z], [x * .10, .24, z + (z < 0 ? -.03 : .01)], .066, .034), coat, {...wool, bone: b, k: .05})
      s.add(limb([x * .10, .24, z + (z < 0 ? -.03 : .01)], [x * .10, .06, z], .032, .026), coat, {...wool, bone: b, k: .02})
      s.add(limb([x * .10, .05, z], [x * .10, .018, z + .008], .033, .037), [.055, .038, .03], {bone: b, finish: LEATHER})
    }
  }
  s.add(limb([0, .61, -.31], [0, .70, -.375], .034, .020), coat, {...wool, bone: 'tail', k: .03})
  s.add(ring([0, .665, .262], .098, .014), [.34, .045, .03], {bone: 'neck', finish: LEATHER})
  s.add(ball([0, .575, .362], .030), [.66, .45, .13], {bone: 'neck', finish: METAL})
  return {mesh: s.build([-.24, -.01, -.45], [.24, 1.06, .62], .0145), bones: s.bones, joints: GOAT}
}
export function tub() {
  const s = new Sculpt(['root'])
  const wall = p => { const r = Math.hypot(p[0], p[2]), R = .355 + p[1] * .16; return Math.max(Math.abs(r - R) - .020, -p[1], p[1] - .30) }
  s.add(wall, p => { const a = Math.atan2(p[2], p[0]) * 18 / 6.283, n = Math.floor(a), f = a - n; return [.33, .175, .070].map(v => v * (f < .1 ? .35 : .8 + .3 * Math.abs(Math.sin(n * 7.3)))) }, {finish: WOOD})
  s.add(p => Math.max(Math.hypot(p[0], p[2]) - .37, Math.abs(p[1] - .03) - .02), [.22, .11, .045], {finish: WOOD})
  for (const y of [.075, .235]) s.add(p => Math.hypot(Math.hypot(p[0], p[2]) - (.378 + y * .16), Math.max(0, Math.abs(p[1] - y) - .014)) - .009, [.13, .115, .105], {finish: METAL})
  return {mesh: s.build([-.47, -.03, -.47], [.47, .34, .47], .019), bones: ['root'], joints: {root: [null, [0, 0, 0]]}}
}
const DUCK = {body: [null, [0, .1, 0]], head: ['body', [0, .17, .13]]}
const duckling = (drake) => () => {
  const s = new Sculpt(Object.keys(DUCK)), b = drake ? [.42, .39, .35] : [.36, .20, .095], o = {bone: 'body', finish: FUR, skin: 'b'}
  s.add(egg([0, .10, -.01], [.112, .085, .185]), p => p[2] > .085 && drake ? [.17, .07, .04] : b.map(v => v * (.85 + .22 * Math.sin(p[2] * 95) * Math.sin(p[0] * 60))), o)
  s.add(limb([0, .115, -.16], [0, .165, -.235], .050, .018), drake ? [.05, .05, .05] : b, {...o, k: .05})
  for (const x of [1, -1]) s.add(egg([x * .085, .130, -.035], [.036, .055, .135], [.12, 0, x * .3]), p => p[2] < -.07 && p[2] > -.105 ? [.05, .12, .42] : b.map(v => v * .82), {...o, k: .012})
  const c = drake ? [.015, .17, .075] : [.30, .165, .08], h = {bone: 'head', finish: FUR, skin: 'h'}
  s.add(limb([0, .15, .105], [0, .225, .145], .052, .043), p => drake && p[1] < .185 ? [.80, .76, .68] : c, h)
  s.add(egg([0, .262, .158], [.056, .054, .062]), c, {...h, k: .02})
  s.add(egg([0, .247, .232], [.031, .013, .044]), [.62, .39, .04], {bone: 'head', finish: LEATHER})
  for (const x of [1, -1]) s.add(ball([x * .046, .274, .186], .0125), [.012, .010, .010], {bone: 'head', finish: EYE})
  return {mesh: s.build([-.15, -.01, -.27], [.15, .34, .30], .0115), bones: s.bones, joints: DUCK}
}
export const drake = duckling(true), hen = duckling(false)

const BEAVER = {body: [null, [0, .2, 0]], head: ['body', [0, .28, .18]], tail: ['body', [0, .12, -.22]], armL: ['body', [.12, .2, .15]], armR: ['body', [-.12, .2, .15]]}
export function beaver() {
  const s = new Sculpt(Object.keys(BEAVER)), B = [.215, .092, .036], o = {finish: FUR, skin: 'b'}, c = p => B.map(v => v * (.86 + .24 * Math.sin(p[0] * 85 + p[1] * 30) * Math.sin(p[2] * 80)))
  s.add(egg([0, .195, -.04], [.175, .175, .235]), c, {...o, bone: 'body'})
  s.add(egg([0, .285, .175], [.115, .108, .115]), c, {...o, bone: 'head', k: .09})
  s.add(egg([0, .252, .268], [.074, .056, .056]), [.32, .165, .075], {...o, bone: 'head', k: .04})
  s.add(egg([0, .285, .318], [.028, .020, .018]), [.02, .014, .012], {bone: 'head', finish: EYE})
  s.add(box([0, .205, .305], [.022, .026, .008], .004), [.80, .58, .26], {bone: 'head'})
  for (const x of [1, -1]) {
    s.add(ball([x * .085, .372, .145], .030), c, {...o, bone: 'head', k: .02})
    s.add(ball([x * .064, .325, .262], .0155), [.012, .01, .01], {bone: 'head', finish: EYE})
    s.add(limb([x * .125, .20, .12], [x * .085, .13, .285], .046, .030), c, {...o, bone: x > 0 ? 'armL' : 'armR', k: .04})
    s.add(egg([x * .115, .045, .02], [.055, .042, .100]), B.map(v => v * .6), {bone: 'body', finish: LEATHER})
  }
  s.add(egg([0, .075, -.375], [.105, .024, .185]), p => [.10, .062, .045].map(v => v * (Math.sin(p[0] * 120 + p[2] * 120) * Math.sin(p[0] * 120 - p[2] * 120) > 0 ? 1.25 : .7)), {bone: 'tail', finish: LEATHER})
  s.add(limb([0, .13, -.20], [0, .08, -.27], .070, .045), c, {...o, bone: 'tail', k: .05})
  return {mesh: s.build([-.22, -.01, -.58], [.22, .43, .36], .0145), bones: s.bones, joints: BEAVER}
}
export function boulder() {
  const s = new Sculpt(['root'])
  s.add(egg([0, 0, 0], [.34, .29, .31]), p => [.40, .165, .115].map(v => v * (.8 + .3 * Math.sin(p[1] * 22 + Math.sin(p[0] * 9)))), {finish: STONE, skin: 'r'})
  for (const [a, b, c, r] of [[.2, .1, .1, .2], [-.18, -.08, .12, .21], [.05, .16, -.16, .19], [-.1, .14, .1, .17], [.12, -.14, -.12, .2]]) s.add(ball([a, b, c], r), [.36, .145, .10], {finish: STONE, skin: 'r', k: .05})
  return {mesh: s.build([-.45, -.4, -.45], [.45, .4, .45], .034), bones: ['root'], joints: {root: [null, [0, 0, 0]]}}
}
export function pod() {
  const s = new Sculpt(['root'])
  s.add(egg([0, .06, 0], [.075, .068, .135]), p => [.42, .24, .075].map(v => v * (.75 + .4 * Math.abs(Math.sin(Math.atan2(p[1] - .06, p[0]) * 3)))), {finish: WOOD, skin: 'p'})
  s.add(limb([0, .07, .12], [.02, .12, .22], .018, .007), [.20, .22, .05], {skin: 'p', k: .02})
  s.add(egg([.045, .135, .20], [.055, .010, .030], [.2, .4, .3]), [.20, .34, .05], {})
  return {mesh: s.build([-.12, -.02, -.16], [.14, .18, .26], .0145), bones: ['root'], joints: {root: [null, [0, 0, 0]]}}
}
/** Something lost: a corked jar with a rope handle. */
export function keepsake() {
  const s = new Sculpt(['root'])
  s.add(egg([0, .13, 0], [.12, .13, .12]), p => p[1] > .10 && p[1] < .15 ? [.05, .28, .27] : [.60, .42, .26], {finish: STONE, skin: 'j'})
  s.add(limb([0, .22, 0], [0, .30, 0], .055, .062), [.60, .42, .26], {finish: STONE, skin: 'j', k: .03})
  s.add(limb([0, .29, 0], [0, .345, 0], .042, .046), [.36, .20, .09], {finish: WOOD})
  return {mesh: s.build([-.16, -.02, -.16], [.16, .37, .16], .017), bones: ['root'], joints: {root: [null, [0, 0, 0]]}}
}
