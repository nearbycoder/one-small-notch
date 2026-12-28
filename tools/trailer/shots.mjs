// The trailer's shot list. Every shot is the shipping game on the page, put in
// a state and filmed one frame at a time. `cam` gives two places the lens moves
// between: x and z on the ground, y height, yaw, pitch, distance, field of view.
// `pre` runs before the camera rolls, `at` runs game actions at given seconds.
const LATE = "own('WHEEL','SLOT:7','TIMBER','GATE','TRIP','BUCKET','COOPER:3','NOD','FLOW:5','CREST:3','LOOSE:2','WHITE:2','PODS','ORCHARD:3','SIPHON','PIPE:3','GARDEN','DUCK:4','REED','GOAT','RUNON','BREAK','CARVE');"
const machines = (n, kinds = '[1,3,2,1,3,4]') => `for(let i=0;i<${n};i++)g.sim.call('place',i,${kinds}[i%6]);`
const reaches = "g.sim.w.book.opened=4;g.sim.w.book.task.set([9,9,9,1]);"
export const shots = [
  {id: 'dry', secs: 5, pre: 'wait(1)', cam: [{x: -5, z: 46, y: 36, yaw: .30, pitch: .40, dist: 76, fov: 50}, {x: -5.4, z: 52, y: 33.5, yaw: .285, pitch: .375, dist: 70, fov: 49}]},
  {id: 'spade', secs: 6, pre: 'wait(1);stand(74)', cam: [{x: 1.5, z: 24, y: 38.5, yaw: .66, pitch: .42, dist: 40, fov: 38}, {x: .2, z: 24, y: 38.9, yaw: .54, pitch: .43, dist: 33, fov: 38}]},
  {id: 'ready', secs: 5, pre: 'wait(2);stand(70)', cam: [{x: -2.2, z: 19.2, y: 41.1, yaw: 3.65, pitch: .22, dist: 14, fov: 34}, {x: -2.2, z: 19.2, y: 41.3, yaw: 3.42, pitch: .20, dist: 12.4, fov: 34}]},
  {id: 'look', secs: 4, pre: 'wait(1);stand(68)', cam: [{x: -1, z: 26, y: 38.8, yaw: .15, pitch: .295, dist: 22.4, fov: 50}, {x: -1, z: 27.5, y: 38.5, yaw: .13, pitch: .28, dist: 20.6, fov: 50}]},
  {id: 'dig', secs: 2.6, pre: 'wait(2);stand(70)', at: [[.35, 'dig(70,1.5)']], cam: [{x: -2.2, z: 20.4, y: 39.2, yaw: -.42, pitch: .40, dist: 16, fov: 36}, {x: -2.2, z: 20.9, y: 39, yaw: -.34, pitch: .42, dist: 14.5, fov: 36}]},
  {id: 'trickle', secs: 2.6, pre: 'wait(2);stand(70);dig(70,.8);wait(.9)', cam: [{x: -2.2, z: 21.6, y: 38, yaw: 3.42, pitch: .26, dist: 13, fov: 40}, {x: -2.2, z: 21.3, y: 38.2, yaw: 3.34, pitch: .24, dist: 11, fov: 40}]},
  {id: 'breach', secs: 6.2, hud: true, pre: "own('LOOSE:3','CREST:3','FLOW:4','NOD','WHEEL','SLOT:4');wait(2);g.sim.w.book.task[0]=5;g.queue.length=0;stand(66);dig(66,.4,2);wait(1.2)", cam: [{x: -.7, z: 23, y: 37, yaw: 3.45, pitch: .30, dist: 22, fov: 46}, {x: -.7, z: 33, y: 34.5, yaw: 3.62, pitch: .40, dist: 40, fov: 46}]},
  {id: 'works', secs: 6, pre: reaches + LATE + "go(1);" + machines(12) + "wait(4);dig(66,.3,2);wait(4.5)", cam: [{x: 6, z: 26, y: 26, yaw: .75, pitch: .36, dist: 30, fov: 42}, {x: -2, z: 33, y: 24, yaw: .45, pitch: .42, dist: 34, fov: 42}]},
  {id: 'city', secs: 4.5, pre: reaches + LATE + "go(2);" + machines(12, '[2,1,3,2,1,3]') + "wait(4);dig(60,.3,2);wait(9)", cam: [{x: 7, z: 30, y: 12, yaw: .85, pitch: .34, dist: 34, fov: 42}, {x: 2, z: 32, y: 12, yaw: .60, pitch: .38, dist: 32, fov: 42}]},
  {id: 'torrent', secs: 2.4, pre: reaches + LATE + "own('TORRENT','BORE','BOULDER','CREST:4','LOOSE:4','HEAD:3');go(1);" + machines(12, '[3,1,1,3,1,1]') + "wait(5);dig(62,.3,3);wait(2.6)", cam: [{x: 1, z: 24, y: 26, yaw: 3.28, pitch: .30, dist: 21, fov: 50}, {x: 1, z: 30, y: 24.5, yaw: 3.24, pitch: .30, dist: 24, fov: 50}]},
  {id: 'green', secs: 4.1, pre: reaches + LATE + "own('PATIENCE','LILY','FROG','BEES','STILL:3','RENT:4');grow(1);go(0);wait(9);g.queue.length=0;", cam: [{x: 5, z: 36, y: 35, yaw: .9, pitch: .22, dist: 26, fov: 40}, {x: 0, z: 38, y: 34.5, yaw: .65, pitch: .27, dist: 24, fov: 40}]},
  {id: 'map', secs: 2.4, page: true, hud: true, pre: reaches + LATE + "own('ROOTS:3','RENT:2','STILL:2','BARROW','DITCH','EDGE:3');g.sim.w.book.marks=8e5;g.sim.w.book.life_marks=1e9;wait(1);g.queue.length=0;map()", map: [[-60, -30, .8], [-520, -150, .8]]},
  {id: 'seabed', secs: 5.2, pre: reaches + "go(3);wait(1)", cam: [{x: 10, z: 40, y: 0, yaw: .55, pitch: .20, dist: 48, fov: 44}, {x: 4, z: 46, y: 2, yaw: .30, pitch: .18, dist: 44, fov: 44}]},
  {id: 'light', secs: 2.6, pre: reaches + "go(3);wait(1)", cam: [{x: -4, z: 52, y: 8, yaw: -.35, pitch: .10, dist: 30, fov: 46}, {x: -4, z: 52, y: 9, yaw: -.22, pitch: .06, dist: 27, fov: 46}]},
  {id: 'title', secs: 6, title: true, pre: reaches + LATE + "grow(.95);go(0);wait(6);g.queue.length=0;", cam: [{x: 7, z: 48, y: 36, yaw: .22, pitch: .42, dist: 72, fov: 52}, {x: 7, z: 50, y: 36, yaw: .20, pitch: .41, dist: 69, fov: 52}]},
]

/** Stills for the site: the last frame of each. */
const purse = n => `g.sim.w.book.marks=${n};g.sim.w.book.life_marks=${n * 3};`
export const photos = [
  {id: 'shot-1', secs: 1.2, full: true, pre: "own('LOOSE:1','WHEEL');" + purse(74) + "g.sim.w.book.task[0]=2;wait(3);stand(70);dig(70,.7);wait(2.6)"},
  {id: 'shot-2', secs: 1, full: true, pre: "own('LOOSE:3','CREST:3','FLOW:4','NOD','WHEEL','SLOT:4','ROOTS:2','RENT:1','REED','DUCK:2','DITCH');" + purse(1860) + "g.sim.w.book.task[0]=6;grow(.9);go(0);" + machines(4, '[1]') + "wait(5);g.queue.length=0;stand(66);dig(66,.4,2);wait(6)"},
  {id: 'shot-3', secs: 1, full: true, pre: reaches + LATE + purse(48200) + "g.sim.w.book.task[1]=5;go(1);" + machines(12) + "wait(4);dig(66,.3,2);wait(9)"},
  {id: 'shot-4', secs: .5, page: true, full: true, pre: reaches + LATE + "own('ROOTS:3','RENT:2','STILL:2','BARROW','DITCH','EDGE:3');" + purse(8e5) + "wait(1);g.queue.length=0;map();g.ui.map.card.style.display=''"},
  {id: 'shot-5', secs: 1, full: true, pre: reaches + LATE + purse(3.1e6) + "g.sim.w.book.task[2]=4;go(2);" + machines(12, '[2,1,3,2,1,3]') + "wait(4);dig(60,.3,2);wait(12)", cam: [{x: 4, z: 31, y: 12, yaw: .62, pitch: .46, dist: 36, fov: 42}, {x: 4, z: 31, y: 12, yaw: .62, pitch: .46, dist: 36, fov: 42}]},
  {id: 'shot-6', secs: 1, full: true, pre: reaches + LATE + purse(7.4e8) + "g.sim.w.book.task[3]=2;go(3);" + machines(10, '[1,2,3]') + "wait(4);dig(64,.3,2);wait(7)", cam: [{x: 2, z: 36, y: 2, yaw: .42, pitch: .36, dist: 46, fov: 44}, {x: 2, z: 36, y: 2, yaw: .42, pitch: .36, dist: 46, fov: 44}]},
]
