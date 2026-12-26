import { ForestRun } from './forest.mjs'
import { isWood } from './game.mjs'

// 出現順の共有専用。プレイの発行・識別に使う秘密の値とは別に扱う。
export function seeded(seed) {
  if (!Number.isInteger(seed) || seed < 1 || seed > 0xffffffff) throw new RangeError('seed')
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}

// 第1引数はサーバーで発行したプレイの条件。投稿に含まれる自己申告値を参照しない。
// 履歴は成功した判定ごとに1要素。見送りは -1、打撃は整数ミリ秒、先行入力は 0。
export function replay({ seed, rule, day, experienced }, events) {
  if (!['classic', 'daily', 'three'].includes(rule) || typeof experienced !== 'boolean')
    throw new TypeError('rule')
  if (
    typeof day !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    throw new TypeError('day')
  if (!Array.isArray(events) || !events.length || events.length > 10000) throw new RangeError('events')

  const run = new ForestRun(seeded(seed))
  run.rule = rule
  run.experienced = experienced
  run.start(day)
  let elapsed = 0
  let ms = 0
  const advance = (time) => {
    run.advance(time)
    elapsed += time
  }

  advance(650)
  for (const delay of events) {
    if (run.phase === 'feed') advance(run.feint ? 380 : 190)
    if (run.phase !== 'judge' || !Number.isInteger(delay)) throw new TypeError('judge')
    if (!isWood(run.kind)) {
      if (delay !== -1) throw new RangeError('wait')
      advance(run.limit)
      advance(360)
      continue
    }
    if (delay < 0 || delay >= run.limit) throw new RangeError('tap')
    advance(delay)
    run.press()
    ms += delay
    advance(95)
    if (run.phase === 'dent') {
      // 巨大薪・御神木の途中で失敗した場合、打撃時間は残して本数は増やさない。
      advance(180)
      continue
    }
    if (run.phase !== 'hit') throw new TypeError('hit')
    if (run.perfect) advance(180 / 0.48)
    advance(310 - run.age)
    if (run.phase === 'festival') advance(2700)
    if (run.phase === 'ending') advance(6500)
  }
  if (run.score < 1) throw new RangeError('score')
  // 前後の通信や一時停止・最後の失敗動作は含めず、計時の誤差にも余裕を持たせる。
  return { score: run.score, saved: run.saved, ms, critical: run.critical, minTime: Math.floor(elapsed * 0.98) }
}
