const UNIT = ['', '', ' million', ' billion', ' trillion', ' quadrillion', ' quintillion'], SHORT = ['', '', 'M', 'B', 'T', 'Qa', 'Qi']
/** 12,345 · 1.23M · whole numbers as they're spoken. */
export function num(v, long = false) {
  if (!Number.isFinite(v)) return '0'
  if (v < 10 && v % 1 > .05 && v % 1 < .95) return v.toFixed(1)
  if (v < 1e6) return Math.floor(v + .05).toLocaleString('en')
  const k = Math.min(6, Math.floor(Math.log10(v) / 3)), n = v / 1000 ** k
  return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + (long ? UNIT : SHORT)[k]
}
export const time = s => s < 90 ? Math.round(s) + ' seconds' : s < 5400 ? Math.round(s / 60) + ' minutes' : (s / 3600).toFixed(1).replace('.0', '') + ' hours'
