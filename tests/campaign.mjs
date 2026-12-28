// node tests/campaign.mjs [style] [hours] — plays a campaign and prints when things happened.
import {campaign} from './bot.mjs'
const [,, style = 'tinker', hours = '6', full = ''] = process.argv, m = t => (t / 60).toFixed(1).padStart(6)
const t0 = performance.now(), {bot, done, ended} = await campaign(style, 5, +hours * 3600, l => { if (full || l.what !== 'buy') console.log(m(l.t), l.what, l.x, l.what === 'task' ? '· marks ' + l.marks.toFixed(0) : '') })
const b = bot.b, buys = bot.log.filter(l => l.what === 'buy')
const gap = bot.log.filter(l => l.what === 'buy' || l.what === 'task' || l.what === 'dry').map(l => l.t), worst = gap.map((t, i) => [t - (gap[i - 1] || 0), t]).sort((p, q) => q[0] - p[0])[0]
console.log(style, done ? 'done' : 'NOT DONE', ended ? 'ended' : '', 'play', m(bot.t), 'min + menus', m(bot.menu), 'min · upgrades', bot.owned.length, '· floods', b.floods, '· years', b.year, '· marks', b.life_marks.toExponential(2), '· first buy', buys[0]?.t.toFixed(0) + 's · quietest', m(worst[0]), 'min at', m(worst[1]), '· pace', Array.from(b.pace, p => p.toFixed(0)).join('/'), '· took', ((performance.now() - t0) / 1000).toFixed(0) + 's')
