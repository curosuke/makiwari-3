import assert from 'node:assert/strict'
import test from 'node:test'
import { ForestRun } from './src/forest.mjs'
import { isWood } from './src/game.mjs'
import { replay, seeded } from './src/replay.mjs'

const session = { seed: 1234, rule: 'three', day: '2026-12-25', experienced: false }

// 操作側では描画フレームごとに進め、実際の判定が成功した瞬間の履歴を収集する。
function play(meta, target) {
  const events = []
  const seen = new Set()
  const run = new ForestRun(seeded(meta.seed), (phase, g) => {
    seen.add(phase)
    if (phase === 'swing') events.push(g.times.at(-1))
    if (phase === 'fly') events.push(-1)
  })
  run.rule = meta.rule
  run.experienced = meta.experienced
  run.start(meta.day)
  let elapsed = 0
  while (run.phase !== 'result' && !(run.score === target && run.phase === 'feed')) {
    assert.ok(elapsed < 5000000, 'プレイが進行していません')
    if (run.phase === 'judge' && isWood(run.kind) && run.age >= run.limit / 2) {
      seen.add(run.kind)
      run.press()
      for (let n = 1; n < run.remaining; n++) run.press()
    }
    run.advance(16)
    elapsed += 16
  }
  const result = replay(meta, events)
  assert.equal(result.score, target)
  assert.equal(result.saved, run.saved)
  assert.equal(result.critical, run.critical)
  assert.equal(result.ms, run.times.reduce((sum, v) => sum + v, 0))
  assert.ok(result.minTime < elapsed && result.minTime > elapsed * 0.9)
  return { events, seen, result }
}

test('クラシックと薪割り３の通常・経験者の出現順を再現する', () => {
  for (const rule of ['classic', 'three']) {
    for (const seed of [1, 43210, 0xffffffff]) {
      for (const experienced of [true, false]) {
        const meta = { ...session, rule, seed, experienced }
        const { events, result } = play(meta, 114)
        assert.deepEqual(replay(meta, events), result)
        assert.throws(() => replay({ ...meta, seed: 0x76543210 }, events))
      }
    }
  }
})

test('会心と見送り、巨大薪の連打、御神木、千本のエンディングを含めて再計算する', () => {
  const { events, seen, result } = play(session, 1001)
  for (const part of ['giant', 'sacred', 'nested', 'dent', 'festival', 'ending']) assert.ok(seen.has(part))
  assert.ok(events.includes(0) && events.includes(-1))
  assert.ok(result.critical > 100)
})

test('日替わりは日付が一致すれば同じ出題。完走後の追加入力は認めない', () => {
  const meta = { ...session, rule: 'daily' }
  const { events, result } = play(meta, 100)
  assert.deepEqual(replay({ ...meta, seed: 12345678, experienced: true }, events), result)
  assert.throws(() => replay({ ...meta, day: '2026-12-26' }, events))
  for (const extra of [0, -1]) assert.throws(() => replay(meta, [...events, extra]))
})

test('末尾の見送りを残し、途中まで打った巨大薪は本数に含めない', () => {
  const events = [0, 0, 0, -1]
  assert.equal(replay(session, events).saved, 1)
  const game = new ForestRun(seeded(session.seed))
  game.start(session.day)
  const prefix = []
  for (let i = 0; i < 100; i++) {
    game.advance(3000)
    if (game.phase !== 'judge') continue
    if (game.kind === 'giant') break
    if (isWood(game.kind)) {
      prefix.push(0)
      game.press()
    } else prefix.push(-1)
  }
  assert.equal(game.kind, 'giant')
  const partial = replay(session, [...prefix, 91, 38])
  assert.equal(partial.score, game.score)
  assert.equal(partial.ms, 129)
  assert.equal(replay(session, [...prefix, 91, 38, 0]).score, game.score + 1)
  assert.throws(() => replay(session, [...prefix, 0, 980]))
})

test('反応時間の境界と会心のスローを含む所要時間の下限', () => {
  assert.equal(replay(session, [1989]).score, 1)
  assert.equal(replay(session, [995]).critical, 1)
  const base = 650 + 190 + 95
  assert.equal(replay(session, [0]).minTime, Math.floor((base + 310) * 0.98))
  assert.equal(replay(session, [995]).minTime, Math.floor((base + 995 + 505) * 0.98))
})

test('フェイクへの打撃、あり得ない履歴やセッションを拒否する', () => {
  for (const events of [
    null, {}, [], [-1], [-2], [1990], [2.5], [NaN], [Infinity], ['1'], [null], [true],
    [0, 0, 0, 1], [0, -1], new Array(10001).fill(0),
  ]) {
    assert.throws(() => replay(session, events))
  }
  for (const patch of [
    { seed: 0 }, { seed: 0x100000000 }, { seed: -1 }, { seed: 1.01 }, { rule: 'zen' },
    { rule: 'x' }, { day: '2026-02-29' }, { day: 'invalid' }, { experienced: 1 },
  ]) assert.throws(() => replay({ ...session, ...patch }, [1]))
})
