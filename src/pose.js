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
  // フェイントはいったん置きかけ、手元へ戻してから正しい品を運ぶ。入れ替え点では完全に手の中。
  const bait = feeding && g.feint && a < 190
  const kind = bait ? g.feint : g.kind
  const feedAge = bait ? 155 * Math.sin((Math.PI * a) / 190) : a - (feeding && g.feint ? 190 : 0)
  const foxJump = kind === 'fox'
  const foxMiss = foxJump && (p === 'oops' || failed)
  const inside = !!g.sizeLevel && !bait
  const dented = (kind === 'giant' && g.remaining < 3) || (kind === 'sacred' && g.remaining < 5)
  const tear = failed && !foxJump && g.miss === 'plush' ? (p === 'miss' ? a / 1000 : 1.15) : -1
  const dent = p === 'dent'
  const party = p === 'festival' ? a / 1000 : -1
  const reach =
    inside || dented || foxJump
      ? 0
      : feeding
        ? smooth(feedAge / 190)
        : judging
          ? 1 - smooth(a / 163)
          : swing
            ? 1 - smooth(((p === 'oops' ? g.wrongTime : g.times[g.times.length - 1]) || 0) / 163 + a / 106)
            : 0
  const lift = feeding && !inside ? 1 - smooth(feedAge / 190) : 0
  const phase = hit || dent ? a : tear >= 0 ? tear * 1000 : failed && foxJump && p === 'miss' ? a : -1
  const s = swing
    ? 0.51 * (a / 95) ** 1.85
    : dent
      ? (0.51 + 0.063 * smooth(a / 27)) * (1 - smooth((a - 33) / 147))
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
  const shake =
    (hit || dent || tear >= 0) && !still
      ? (dent ? 0.033 : hit && g.perfect ? 0.073 : 0.048) * Math.sin(a / 16) * Math.exp(-a / 74)
      : 0
  const hold = p === 'title' ? 1 : p === 'ready' ? 1 - smooth(a / 500) : 0
  const space = smooth((width - 3.8) / 1.7)
  const axeX = real ? hold * space * 0.91 : 0
  // 縦持ちのタイトルで斧の刃がロゴにかからないよう構えを低くする。開始時に元の位置へ戻す。
  const axeDrop = real ? hold * (1 - space) * (1 - smooth((height - 6.3) / 1.5)) * 0.56 : 0
  const exit = flying
    ? smooth(a / 360)
    : foxMiss
      ? p === 'result'
        ? 1
        : smooth((a + (failed ? 95 : 0)) / 195)
      : 0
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
  let size = feeding ? smooth(feedAge / 78) : 1 - smooth((exit - 0.44) / 0.56)
  if (
    !foxJump &&
    (kind === 'bear' ||
      kind === 'woodBear' ||
      kind === 'woodBird' ||
      kind === 'chick' ||
      kind === 'owl' ||
      kind === 'blue')
  )
    size *= 1 + 0.115 * smooth((height - 7.6) / 4) * (1 - smooth(Math.max(0, tear) * 2))
  if (inside) size *= 1 - Math.min(2, g.sizeLevel) * 0.105
  let angle = lift * -0.12 - 1.4 * exit
  // 外側が割れたら中身を出し、次の搬入フレームで軽く弾ませる。節目の演出をまたぐ時だけ最初から出す。
  const continuous = g.score % 100 !== 0 && (g.rule !== 'three' || g.score % 500 !== 499)
  const next = hit && continuous ? g.queue?.[0] : null
  const peek =
    next?.sizeLevel && a > 118
      ? { kind: next.kind, size: 0.69 * (1 - next.sizeLevel * 0.105) * smooth((a - 118) / 192) }
      : null
  if (feeding && inside) {
    const u = clamp(a / 190)
    const start = continuous ? 0.69 : 0
    size = (start + (1 - start) * smooth(u * 1.42)) * (1 - g.sizeLevel * 0.105)
    position[1] += 0.201 * Math.sin(Math.PI * u)
    angle = 0.129 * Math.sin(Math.PI * 2 * u)
  }
  if (dent) angle += still ? 0 : 0.039 * Math.sin(a / 12) * Math.exp(-a / 65)
  if (foxJump) {
    // キツネ自身が飛び乗る。間違って押しても刃が着く前にかわす。
    const side = lift + exit
    angle = -0.17 * Math.sin(side * Math.PI) * (lift ? 1 : -1)
    position[0] = side * (real ? 1.42 : 1.87)
    position[1] = 0.82 * (1 - side) + 0.51 * Math.sin(side * Math.PI)
    position[2] = -0.18 * side + 0.11 * Math.sin(side * Math.PI)
    size = real ? 1 - smooth((side - 0.38) / 0.62) : 1 + side
  }
  const clear = p !== 'title' && g.score && g.score % 100 === 0 && !hit && (party < 0 || party > 2.61)
  return {
    p,
    a,
    kind,
    foxJump,
    peek,
    feedAge,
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
