// Makes the pictures on the site out of the game itself.
//   node tools/trailer/film.mjs STILLS --photo && node tools/media.mjs STILLS FRAMES
import {chromium} from 'playwright'
import {execFileSync, spawnSync} from 'node:child_process'
import {serve} from './serve.mjs'
const [, , stills, frames] = process.argv, out = new URL('../docs/media/', import.meta.url).pathname, ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a])
for (let i = 1; i <= 6; i++) ff('-i', `${stills}/shot-${i}/00000.jpg`, '-vf', 'scale=1280:-1:flags=lanczos', '-q:v', '3', `${out}shot-${i}.jpg`)
if (frames) {
  ff('-i', `${frames}/title/00300.jpg`, '-vf', 'crop=1920:1008:0:36,scale=1200:630:flags=lanczos', '-q:v', '2', out + 'cover.jpg')
  ff('-i', `${frames}/works/00190.jpg`, '-vf', 'scale=1280:-1:flags=lanczos', '-q:v', '3', out + 'poster.jpg')
}
// Cracked clay that tiles: the edges between the cells of a wrapped scatter of points.
{ const N = 640, G = 9, buf = Buffer.alloc(N * N * 3), h = (x, y, s) => { const q = Math.sin(((x + G) % G) * 127.1 + ((y + G) % G) * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q) }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * G, v = y / N * G, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0
    for (let m = -1; m < 2; m++) for (let n = -1; n < 2; n++) { const d = Math.hypot(i + m + h(i + m, j + n, 1) - u, j + n + h(i + m, j + n, 2) - v); if (d < a) { b = a; a = d; id = h(i + m, j + n, 3) } else if (d < b) b = d }
    const e = Math.min(1, Math.max(0, (b - a) * 14 + h(x % 97, y % 89, 4) * .3)), k = (222 + id * 12 + h(x, y * 7, 5) * 8) * (.74 + .26 * e), o = (y * N + x) * 3
    buf[o] = Math.min(255, k * 1.03); buf[o + 1] = k * .97; buf[o + 2] = k * .92
  }
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${N}x${N}`, '-i', '-', '-q:v', '5', out + 'clay.jpg'], {input: buf}) }
const {server, addr} = await serve(0), browser = await chromium.launch({channel: 'chromium', args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-features=Vulkan']})
{ const pg = await browser.newPage({viewport: {width: 1600, height: 900}}); await pg.goto(addr); await pg.waitForFunction(() => globalThis.dam); await pg.addStyleTag({content: '.name,#cut,.step{visibility:hidden}'}); await pg.waitForTimeout(2500); await pg.screenshot({path: out + 'hero.jpg', type: 'jpeg', quality: 80}); await pg.close() }
{ const pg = await browser.newPage({viewport: {width: 512, height: 512}}); await pg.setContent(`<style>*{margin:0}img{width:512px;height:512px;display:block}</style><img src="${addr}media/icon.svg">`); await pg.waitForTimeout(400); await pg.screenshot({path: out + 'icon-512.png', omitBackground: true}); await pg.close() }
await browser.close(); server.close()
