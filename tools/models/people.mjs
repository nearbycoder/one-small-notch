import {Sculpt, ball, egg, limb, box, ring, smin, smax, mix, rotation, SKIN, CLOTH, STRAW, LEATHER, METAL, WOOD, EYE, FUR, PLAIN} from './sdf.mjs'
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

// Joint positions in the bind pose: child, parent, place.
export const TAMSIN_JOINTS = {
  hips: [null, [0, .60, 0]], chest: ['hips', [0, .80, 0]], head: ['chest', [0, 1.07, .01]], hat: ['head', [0, 1.36, -.02]],
  armL: ['chest', [.165, .985, 0]], foreL: ['armL', [.275, .80, .02]], handL: ['foreL', [.335, .635, .05]],
  armR: ['chest', [-.165, .985, 0]], foreR: ['armR', [-.275, .80, .02]], handR: ['foreR', [-.335, .635, .05]],
  legL: ['hips', [.095, .58, 0]], shinL: ['legL', [.115, .33, .02]], footL: ['shinL', [.12, .10, 0]],
  legR: ['hips', [-.095, .58, 0]], shinR: ['legR', [-.115, .33, .02]], footR: ['shinR', [-.12, .10, 0]],
  braid: ['head', [-.05, 1.12, -.15]], tail: ['braid', [-.09, .95, -.185]],
}
const SKINC = [.62, .33, .20], ROSE = [.66, .27, .19], HAIR = [.028, .019, .017], RED = [.34, .045, .03], CREAM = [.78, .66, .47], TROU = [.085, .052, .036], BOOT = [.13, .06, .028], BAG = [.24, .115, .045], STRAWC = [.70, .47, .17]

export function tamsin() {
  const s = new Sculpt(Object.keys(TAMSIN_JOINTS)), J = Object.fromEntries(Object.entries(TAMSIN_JOINTS).map(([k, v]) => [k, v[1]]))
  // Head: broad cheeks, small chin, a proper nose.
  const face = p => { const c = Math.exp(-((Math.abs(p[0]) - .10) ** 2 + (p[1] - 1.165) ** 2) / .0022) * (p[2] > .08 ? 1 : 0); return SKINC.map((v, i) => mix(v, ROSE[i], c * .6)) }
  const h = {bone: 'head', finish: SKIN, skin: 'face'}
  s.add(egg([0, 1.225, .005], [.168, .172, .160]), face, h)
  s.add(egg([.075, 1.165, .062], [.078, .066, .075]), face, {...h, k: .05})
  s.add(egg([-.075, 1.165, .062], [.078, .066, .075]), face, {...h, k: .05})
  s.add(egg([0, 1.112, .070], [.058, .040, .060]), face, {...h, k: .05})
  s.add(egg([0, 1.198, .166], [.021, .019, .023]), ROSE, {...h, k: .018})
  s.add(limb([0, 1.245, .152], [0, 1.205, .162], .012, .015), face, {...h, k: .03})
  for (const x of [1, -1]) {
    s.add(egg([x * .165, 1.205, .0], [.022, .038, .028]), ROSE, {...h, k: .02})
  }
  // Hair: cap, side locks, the braid over her back.
  const hair = {bone: 'head', skin: 'hair', finish: FUR}
  const cap = egg([0, 1.262, -.022], [.185, .178, .176]), cut = box([0, 1.16, .16], [.135, .150, .12], .05)
  s.add(p => smax(cap(p), -cut(p), .02), HAIR, hair)
  s.add(limb([.150, 1.27, .070], [.158, 1.14, .055], .030, .016), HAIR, {...hair, k: .03})
  s.add(limb([-.150, 1.27, .070], [-.158, 1.14, .055], .030, .016), HAIR, {...hair, k: .03})
  for (let i = 0; i < 9; i++) {
    const t = i / 8, x = -.045 - t * .055, y = 1.135 - t * .33, z = -.150 - Math.sin(t * 2.4) * .045
    s.add(egg([x + (i & 1 ? .010 : -.010), y, z], [.040 - t * .013, .031, .037 - t * .012], [0, 0, i & 1 ? .5 : -.5]), HAIR, {bone: t < .5 ? 'braid' : 'tail', skin: 'braid', k: .006, finish: FUR})
  }
  s.add(ring([-.101, .80, -.182], .016, .013), [.03, .33, .30], {bone: 'tail'})
  s.add(limb([-.102, .79, -.182], [-.106, .73, -.178], .020, .008), HAIR, {bone: 'tail', finish: FUR})
  // The hat. Wide, a little crooked, older than she is.
  const tip = rotation([-.27, 0, .06])
  const hat = p => {
    const q = tip([p[0], p[1] - 1.345, p[2] + .02]), r = Math.hypot(q[0], q[2]), a = Math.atan2(q[2], q[0])
    const droop = -.035 * (r / .5) ** 2 - .012 * Math.sin(a * 2 + 1) * (r / .5) ** 2
    const brim = Math.max(Math.abs(q[1] - droop) - .0125, r - .425)
    const dome = Math.abs(Math.hypot(r * 1.02, (q[1] + .02) * 1.05) - .205) - .013
    const crown = smax(dome, -(q[1] - droop + .004), .02)
    const lid = Math.hypot(Math.hypot(r - .417, q[1] - droop)) - .0185
    return Math.min(smin(brim, crown, .05), lid)
  }
  s.add(p => { const q = tip([p[0], p[1] - 1.345, p[2] + .02]), r = Math.hypot(q[0], q[2]); return Math.max(hat(p), r < .195 && q[1] < .02 ? .195 - r : -1) }, p => { const r = Math.hypot(p[0], p[2] + .02), n = Math.sin(r * 88) * .5 + .5; return STRAWC.map(v => v * mix(.74, 1.08, n)) }, {bone: 'hat', finish: STRAW})
  s.add(p => { const q = tip([p[0], p[1] - 1.345, p[2] + .02]); return Math.hypot(Math.hypot(q[0], q[2]) - .213, Math.max(0, Math.abs(q[1] - .022) - .014)) - .010 }, [.30, .05, .035], {bone: 'hat', finish: CLOTH})
  // Body and shirt.
  s.add(limb([0, .66, 0], [0, .94, 0], .140, .132), CREAM, {bone: 'chest', finish: CLOTH, skin: 'shirt'})
  s.add(limb([0, 1.0, 0], [0, 1.10, .01], .060, .055), SKINC, {bone: 'chest', finish: SKIN})
  for (const x of [1, -1]) {
    const L = x > 0 ? 'L' : 'R', a = J['arm' + L], f = J['fore' + L], w = J['hand' + L]
    s.add(limb(a, f, .070, .062), CREAM, {bone: 'arm' + L, finish: CLOTH, skin: 'shirt', k: .05})
    s.add(ball([f[0] - x * .004, f[1] + .012, f[2]], .070), CREAM, {bone: 'arm' + L, finish: CLOTH, skin: 'shirt', k: .02})
    s.add(limb([f[0], f[1] - .035, f[2] + .006], [f[0] + x * .012, f[1] - .062, f[2] + .010], .056, .054), CREAM.map(v => v * .92), {bone: 'fore' + L, finish: CLOTH})
    s.add(limb(f, w, .042, .036), SKINC, {bone: 'fore' + L, finish: SKIN, skin: 'arm' + L})
    s.add(egg([w[0] + x * .008, w[1] - .032, w[2] + .012], [.036, .050, .040]), SKINC, {bone: 'hand' + L, finish: SKIN, skin: 'arm' + L, k: .03})
    s.add(limb([w[0] - x * .018, w[1] - .015, w[2] + .034], [w[0] - x * .020, w[1] - .050, w[2] + .052], .015, .012), SKINC, {bone: 'hand' + L, finish: SKIN, skin: 'arm' + L, k: .015})
    // Baggy trousers, gathered over laced boots.
    const l = J['leg' + L], k = J['shin' + L], o = J['foot' + L]
    s.add(limb([l[0] * .8, l[1] + .02, 0], [k[0] + x * .012, k[1], k[2]], .132, .122), TROU, {bone: 'leg' + L, finish: CLOTH, skin: 'trousers', k: .06})
    s.add(limb([k[0] + x * .012, k[1] - .02, k[2]], [o[0] + x * .006, .205, .002], .120, .100), TROU, {bone: 'shin' + L, finish: CLOTH, skin: 'trousers', k: .05})
    s.add(ring([o[0] + x * .004, .185, .0], .066, .021, 1.1), TROU.map(v => v * 1.35), {bone: 'shin' + L, finish: CLOTH})
    s.add(limb([o[0], .185, 0], [o[0], .075, 0], .063, .062), BOOT, {bone: 'foot' + L, finish: LEATHER, skin: 'boot' + L})
    s.add(egg([o[0] + x * .008, .052, .060], [.066, .054, .108]), BOOT, {bone: 'foot' + L, finish: LEATHER, skin: 'boot' + L, k: .05})
    s.add(box([o[0] + x * .007, .014, .046], [.066, .014, .118], .012), [.035, .02, .014], {bone: 'foot' + L, finish: LEATHER})
    for (let i = 0; i < 3; i++) s.add(limb([o[0] - .024, .098 + i * .028, .060 - i * .002], [o[0] + .024, .098 + i * .028, .060 - i * .002], .0065, .0065), [.52, .36, .17], {bone: 'foot' + L})
    s.add(box([x * .150, .588, .058], [.050, .060, .034], .016, [0, x * .5, 0]), BAG, {bone: 'hips', finish: LEATHER})
    s.add(box([x * .154, .616, .068], [.053, .026, .036], .014, [0, x * .5, 0]), BAG.map(v => v * .8), {bone: 'hips', finish: LEATHER})
    s.add(ball([x * .172, .600, .100], .009), [.62, .43, .13], {bone: 'hips', finish: METAL})
  }
  s.add(egg([0, .585, 0], [.158, .105, .130]), TROU, {bone: 'hips', finish: CLOTH, skin: 'trousers', k: .06})
  s.add(p => Math.hypot(Math.hypot(p[0], p[2] * 1.06) - .148, Math.max(0, Math.abs(p[1] - .668) - .017)) - .012, BAG.map(v => v * .7), {bone: 'hips', finish: LEATHER})
  s.add(box([0, .668, .150], [.030, .025, .010], .006), [.62, .43, .13], {bone: 'hips', finish: METAL})
  s.add(limb([.066, .640, .150], [.074, .545, .152], .012, .018), [.03, .33, .30], {bone: 'hips', finish: CLOTH})
  // The shawl: a thin cone with folds, longer at the back point.
  const edge = a => .775 - .085 * Math.max(0, -Math.sin(a)) ** 2 - .035 * Math.max(0, Math.sin(a)) ** 3
  const shawl = p => {
    const a = Math.atan2(p[2] - .005, p[0]), r = Math.hypot(p[0], p[2] - .005), t = clamp((1.075 - p[1]) / .30, 0, 1.25)
    const wide = .075 + .235 * Math.pow(t, .72) + Math.sin(a * 9 + t * 1.5) * .011 * t + Math.sin(a * 4 + .7) * .008 * t
    const flat = wide * (1 - .17 * Math.abs(Math.sin(a)) * t)
    return Math.max((r - flat - .012) * .82, edge(a) - p[1], p[1] - 1.082)
  }
  s.add(shawl, p => {
    const a = Math.atan2(p[2] - .005, p[0]), up = p[1] - edge(a), z = Math.abs(((a * 3.6 + 20) % 1) - .5) * 2
    const line = Math.abs(up - .034 - z * .040), hem = up < .013
    return line < .0098 || hem ? CREAM : RED
  }, {bone: 'chest', finish: CLOTH})
  s.add(ring([0, 1.075, .005], .072, .023), RED.map(v => v * 1.1), {bone: 'chest', finish: CLOTH})
  s.add(limb([.0, 1.045, .092], [.030, .955, .150], .024, .012), RED, {bone: 'chest', finish: CLOTH})
  s.add(limb([.0, 1.045, .092], [-.030, .940, .152], .024, .012), RED, {bone: 'chest', finish: CLOTH})
  return {mesh: s.build([-.55, -.01, -.55], [.55, 1.62, .55], .0122), bones: s.bones, joints: TAMSIN_JOINTS}
}

/** Grandmother's spade. The blade's tip is the origin, the handle runs up. */
export function spade() {
  const s = new Sculpt(['root']), ASH = [.42, .235, .095], IRON = [.115, .105, .10]
  s.add(p => {
    const x = p[0], y = p[1], half = .118 * Math.min(1, .52 + Math.sqrt(clamp(y / .13, 0, 1)) * .48) * (y > .22 ? 1 - (y - .22) * 1.1 : 1)
    const bow = (x * x) * 1.6 - .012
    return Math.max(Math.abs(p[2] - bow) - .0115, Math.abs(x) - half, -y, y - .295) * .85
  }, p => IRON.map(v => v * (p[1] < .05 ? 2.1 : 1) + (Math.sin(p[0] * 60) * Math.sin(p[1] * 43) > .5 ? .035 : 0)), {finish: METAL})
  s.add(limb([0, .235, 0], [0, .44, .0], .026, .022), IRON, {finish: METAL, k: .02})
  s.add(limb([0, .42, 0], [0, 1.08, 0], .0185, .0175), p => ASH.map(v => v * (.86 + .2 * Math.sin(p[1] * 70))), {finish: WOOD})
  s.add(limb([-.052, 1.09, 0], [.052, 1.09, 0], .0195, .0195), ASH.map(v => v * .8), {finish: WOOD})
  s.add(ring([0, .435, 0], .022, .008), [.45, .30, .10], {finish: METAL})
  return {mesh: s.build([-.16, -.02, -.07], [.16, 1.13, .07], .0125), bones: ['root'], joints: {root: [null, [0, 0, 0]]}}
}
