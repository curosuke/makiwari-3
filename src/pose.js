import { clamp, smooth } from './game.mjs'

// どちらの描画でも同じ時刻に刃が当たり、同じ軌道で薪が運ばれる。
export function frameHeight(w, h, real) {
  if (!real) return Math.max(6.05, (7.07 * h) / w)
  return Math.max(3.96, (3.78 * h) / w)
}
export function pose(g, width, height, still, real = false) {
  const p = g.phase,
    a = g.age,
    feeding = p === 'feed',
    judging = p === 'judge',
    hit = p === 'hit',
    swing = p === 'swing' || p === 'oops',
    flying = p === 'fly',
    failed = p === 'miss' || p === 'result'
  const tear = failed && g.miss === 'plush' ? (p === 'miss' ? a / 1000 : 1.15) : -1
  const party = p === 'festival' ? a / 1000 : -1
  const reach = feeding
    ? smooth(a / 190)
    : judging
      ? 1 - smooth(a / 163)
      : swing
        ? 1 - smooth(((p === 'oops' ? g.wrongTime : g.times[g.times.length - 1]) || 0) / 163 + a / 106)
        : 0
  const lift = feeding ? 1 - smooth(a / 190) : 0
  const phase = hit ? a : tear >= 0 ? tear * 1000 : -1
  const s = swing
    ? 0.51 * (a / 95) ** 1.85
    : phase < 0
      ? 0
      : phase < 37
        ? 0.51 + 0.49 * smooth(phase / 37)
        : 1 - smooth((phase - 50) / (hit ? 260 : 548))
  const joy = hit
    ? Math.sin(Math.PI * clamp(a / 310))
    : flying
      ? Math.sin(Math.PI * clamp(a / 360))
      : party >= 0
        ? 0.8 * smooth(a / 270) * (1 - smooth((a - 2050) / 600))
        : 0
  const alarm = failed ? (p === 'result' ? 0.36 : smooth(a / 90) * (1 - 0.64 * smooth((a - 440) / 280))) : 0
  const focus = real ? 1.07 + 0.19 * smooth((height - 4) / 2) : 1.39 + 0.3 * smooth((height - 7.7) / 2.5)
  const shake = (hit || tear >= 0) && !still ? 0.048 * Math.sin(a / 16) * Math.exp(-a / 74) : 0
  const hold = p === 'title' ? 1 : p === 'ready' ? 1 - smooth(a / 500) : 0
  const space = smooth((width - 3.8) / 1.7)
  const axeX = real ? hold * space * 0.91 : 0
  const axeDrop = real ? hold * (1 - space) * (1 - smooth((height - 4.9) / 1.5)) * 0.56 : 0
  const exit = flying ? smooth(a / 360) : 0
  const position = real
    ? [
        -1.15 * lift - 1.5 * exit,
        0.82 + 0.32 * Math.sin(lift * Math.PI) + 0.8 * Math.sin(exit * Math.PI),
        -0.4 * lift - 1.4 * exit,
      ]
    : [
        0.92 * lift + 1.37 * exit,
        0.82 + 0.16 * Math.sin(Math.PI * lift) + 0.96 * Math.sin(exit * Math.PI),
        0.34 * lift - 1.6 * exit,
      ]
  let size = feeding ? smooth(a / 78) : 1 - smooth((exit - 0.44) / 0.56)
  if (g.kind !== 'log' && g.kind !== 'fork')
    size *= 1 + 0.115 * smooth((height - 7.6) / 4) * (1 - smooth(Math.max(0, tear) * 2))
  const angle = lift * -0.12 - 1.4 * exit
  const clear = p !== 'title' && g.score && g.score % 100 === 0 && !hit && (party < 0 || party > 2.61)
  return {
    p,
    a,
    feeding,
    hit,
    tear,
    party,
    reach,
    lift,
    s,
    joy,
    alarm,
    focus,
    shake,
    axeX,
    axeDrop,
    exit,
    position,
    size,
    angle,
    pile: [clear ? 0 : g.score, hit ? a / 1000 : -1, width, height, smooth((party - 2.08) / 0.53)],
  }
}
