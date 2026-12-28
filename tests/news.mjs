// When did the player last see something new? New means an upgrade never owned
// before, a finished goal, or a new reach. Buying things back after a dry year
// is not new, and neither is another year.
export class News {
  constructor(names) { this.names = names; this.had = new Set(); this.done = 0; this.opened = 1; this.log = [{t: 0, what: 'start'}] }
  /** Look at the book and write down what wasn't there last time. */
  look(t, book) {
    const add = what => this.log.push({t, what})
    book.rank.forEach((n, i) => { if (n && !this.had.has(i)) { this.had.add(i); add(this.names[i]) } })
    const done = book.task.reduce((a, b) => a + b, 0); if (done > this.done) { this.done = done; add('goal ' + Array.from(book.task).join()) }
    if (book.opened > this.opened) { this.opened = book.opened; add('reach ' + book.opened) }
  }
  /** The stretches with nothing new, longest first, in minutes. */
  gaps(end) { const l = end == null ? this.log : [...this.log, {t: end, what: 'end'}]; return l.slice(1).map((e, i) => ({mins: (e.t - l[i].t) / 60, from: l[i].t / 60, to: e.t / 60, after: l[i].what, then: e.what})).sort((a, b) => b.mins - a.mins) }
  text(end, n = 3) { return this.gaps(end).slice(0, n).map(g => `${g.mins.toFixed(1)} min (${g.from.toFixed(1)} to ${g.to.toFixed(1)}, ${g.after} … ${g.then})`).join('; ') }
}
