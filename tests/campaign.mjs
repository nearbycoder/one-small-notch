// node tests/campaign.mjs [style] [hours] — plays a campaign and prints when things happened.
import {campaign} from './bot.mjs'
const [,, style = 'tinker', hours = '6', full = ''] = process.argv, m = t => (t / 60).toFixed(1).padStart(6)
const t0 = performance.now(), {bot, done, ended} = await campaign(style, 5, +hours * 3600, l => { if (full || l.what !== 'buy') console.log(m(l.t), l.what, l.x, l.what === 'task' ? '· marks ' + l.marks.toFixed(0) : '') })
const b = bot.b, buys = bot.log.filter(l => l.what === 'buy')
console.log(style, done ? 'done' : 'NOT DONE', ended ? 'ended' : '', 'play', m(bot.t), 'min + menus', m(bot.menu), 'min · upgrades', bot.owned.length, '· floods', b.floods, '· years', b.year, '· marks', b.life_marks.toExponential(2), '· first buy', buys[0]?.t.toFixed(0) + 's · nothing new for', bot.news.text(), '· pace', Array.from(b.pace, p => p.toFixed(0)).join('/'), '· took', ((performance.now() - t0) / 1000).toFixed(0) + 's')
