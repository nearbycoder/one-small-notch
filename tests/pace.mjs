// Something new at least every fifteen minutes: a first-time upgrade, a finished
// goal or a new reach. Whole campaigns, so it takes a while.
//   node tests/pace.mjs [quick]     quick plays the weak spot and the two middling players
// The clumsiest bot is played for the record and isn't held to the limit.
import {execFile} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const LIMIT = 15, quick = process.argv[2] === 'quick', me = fileURLToPath(import.meta.url)
if (process.argv[2] === 'one' && process.argv[3] === 'short-of-siphons') {
  // The worst moment to let the spring go dry: 60,000 marks short of Siphons. Picked up just after, and played until they're bought.
  globalThis.matchMedia = () => ({matches: false})
  const {Middling} = await import('./bot.mjs'), {game, C} = await import('./host.mjs'), {unpack} = await import('../docs/play/js/save.js'), {readFileSync} = await import('node:fs'), at = e => new URL('./old/dried-up-short-of-siphons.' + e, import.meta.url)
  const b = new Middling(await game(1), 'middling', +process.argv[4]); await unpack(b.g, readFileSync(at('bin')).slice()); JSON.parse(readFileSync(at('json'), 'utf8')).had.forEach(i => b.news.had.add(i)); b.news.look(0, b.b); b.news.log = [{t: 0, what: 'start'}]
  while (b.t < 40 * 60 && !b.b.rank[C.SIPHON]) { b.turn(); b.roam() }
  console.log(JSON.stringify({ended: b.b.rank[C.SIPHON] > 0, mins: b.t / 60, menus: b.menu / 60, ups: b.owned.length, gap: b.news.gaps(b.t)[0].mins, text: b.news.text(b.t, 1)}))
} else if (process.argv[2] === 'one') {
  const {campaign} = await import('./bot.mjs'), [,,, style, seed] = process.argv, {bot, ended} = await campaign(style, +seed, 7 * 3600)
  console.log(JSON.stringify({ended, mins: bot.t / 60, menus: bot.menu / 60, ups: bot.owned.length, gap: bot.news.gaps()[0].mins, text: bot.news.text()}))
} else {
  const jobs = ['short-of-siphons 1', 'short-of-siphons 2', 'short-of-siphons 3', 'short-of-siphons 4'].concat(quick ? ['middling 5', 'middling-patience 5'] : ['middling 5', 'middling-patience 5', 'middling 6', 'middling-patience 6', 'middling 7', 'middling-patience 7', 'torrent 5', 'patience 5', 'tinker 5', 'thrifty 5', 'clumsy 5']).map(j => j.split(' ')), all = jobs.length; let bad = 0
  const work = async () => { for (let j; (j = jobs.shift());) {
    const r = await new Promise(ok => execFile(process.execPath, [me, 'one', ...j], (e, out, err) => { try { ok(JSON.parse(out)) } catch { ok({why: String(err || e).slice(-400)}) } }))
    const free = j[0] === 'clumsy', good = r.ended && (free || r.gap <= (j[0] === 'short-of-siphons' ? 12 : LIMIT)); if (!good) bad++
    console.log(good ? 'ok  ' : 'FAIL', j.join(' ').padEnd(20), r.why || `${r.ended ? 'finished' : 'NEVER FINISHED'} in ${r.mins.toFixed(0)} min + ${r.menus.toFixed(0)} in menus, ${r.ups} upgrades, quiet ${r.text}${free ? ' (no limit)' : ''}`) } }
  await Promise.all(Array.from({length: 4}, work)); console.log(`pace: ${all - bad} of ${all} passed`); process.exitCode = bad ? 1 : 0
}
