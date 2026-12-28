// Something new at least every twenty minutes: a first-time upgrade, a finished
// goal or a new reach. Whole campaigns, so it takes a while.
//   node tests/pace.mjs [quick]     quick plays only the two middling players
// The clumsiest bot is played for the record and isn't held to the limit.
import {execFile} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const LIMIT = 20, quick = process.argv[2] === 'quick', me = fileURLToPath(import.meta.url)
if (process.argv[2] === 'one') {
  const {campaign} = await import('./bot.mjs'), [,,, style, seed] = process.argv, {bot, ended} = await campaign(style, +seed, 7 * 3600)
  console.log(JSON.stringify({ended, mins: bot.t / 60, menus: bot.menu / 60, ups: bot.owned.length, gap: bot.news.gaps()[0].mins, text: bot.news.text()}))
} else {
  const jobs = (quick ? ['middling 5', 'middling-patience 5'] : ['middling 5', 'middling-patience 5', 'middling 6', 'middling-patience 6', 'middling 7', 'middling-patience 7', 'torrent 5', 'patience 5', 'tinker 5', 'thrifty 5', 'clumsy 5']).map(j => j.split(' ')), all = jobs.length; let bad = 0
  const work = async () => { for (let j; (j = jobs.shift());) {
    const r = await new Promise(ok => execFile(process.execPath, [me, 'one', ...j], (e, out, err) => { try { ok(JSON.parse(out)) } catch { ok({why: String(err || e).slice(-400)}) } }))
    const free = j[0] === 'clumsy', good = r.ended && (free || r.gap <= LIMIT); if (!good) bad++
    console.log(good ? 'ok  ' : 'FAIL', j.join(' ').padEnd(20), r.why || `${r.ended ? 'finished' : 'NEVER FINISHED'} in ${r.mins.toFixed(0)} min + ${r.menus.toFixed(0)} in menus, ${r.ups} upgrades, quiet ${r.text}${free ? ' (no limit)' : ''}`) } }
  await Promise.all(Array.from({length: 4}, work)); console.log(`pace: ${all - bad} of ${all} passed`); process.exitCode = bad ? 1 : 0
}
