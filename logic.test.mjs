import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, isWood, windowFor } from './src/game.mjs'
const seed = (x) => () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
test('判断時間と境界時刻、長押し相当の多重入力、停止', () => {
  let g = new Run(seed(123))
  g.start()
  g.advance(651)
  g.advance(191)
  assert.equal(g.kind, 'log')
  assert.equal(g.phase, 'judge')
  g.advance(1899)
  g.paused = true
  g.advance(10000)
  g.press()
  assert.equal(g.age, 1899)
  assert.equal(g.phase, 'judge')
  g.paused = false
  for (let i = 0; i < 100; i++) g.press()
  assert.equal(g.times.length, 1)
  g.advance(95)
  assert.equal(g.score, 1)
  g.advance(311)
  g.advance(191)
  g.advance(g.limit)
  g.press()
  assert.equal(g.miss, 'late')
  g.advance(720)
  assert.equal(g.phase, 'result')
  g.start()
  assert.equal(g.score, 0)
  assert.equal(g.miss, '')
  for (let n = 0; n < 400; n++) {
    assert.ok(windowFor(n) >= windowFor(n + 1))
    assert.ok(windowFor(n) >= 420)
  }
})
test('見送り中の連打・木彫りの時間切れは失敗。効果音・飛散前には本数を加算しない', () => {
  for (const kind of ['blue', 'chick', 'bear', 'owl', 'woodBird', 'woodBear', 'log', 'fork']) {
    const g = new Run()
    g.kind = kind
    g.change('feed')
    g.advance(80)
    g.press()
    assert.equal(g.buffer, false)
    if (!isWood(kind)) {
      g.advance(65)
      g.press()
    }
    g.advance(200)
    if (isWood(kind)) {
      assert.equal(g.phase, 'judge')
      g.advance(g.limit)
    } else {
      assert.equal(g.phase, 'oops')
      g.advance(95)
    }
    assert.equal(g.phase, 'miss')
    assert.equal(g.miss, isWood(kind) ? 'late' : 'plush')
    assert.equal(g.score, 0)
  }
})
test('100通りの出現順で各1000本を割り、連続見送りと100本ごとの節目を検証', () => {
  const distribution = {}
  for (let i = 0; i < 100; i++) {
    const g = new Run(seed(i)),
      festivals = [],
      seen = new Set()
    let seq = 0,
      high = 0,
      count = 0,
      first = -1
    g.start()
    for (let j = 0; j < 18000 && festivals.length < 10; j++) {
      const p = g.phase
      if (p === 'judge') {
        seen.add(g.kind)
        distribution[g.kind] = (distribution[g.kind] || 0) + 1
        if (isWood(g.kind)) {
          g.advance(278)
          g.press()
          seq = 0
          count++
        } else {
          if (first === -1) first = g.score
          high = Math.max(high, ++seq)
          g.advance(g.limit)
        }
      } else if (p === 'festival') {
        festivals.push(g.score)
        g.advance(2699)
        g.press()
        assert.equal(g.phase, 'festival')
        g.advance(1)
      } else {
        assert.ok(!['miss', 'result', 'oops', 'title'].includes(p))
        g.advance(2000)
      }
    }
    assert.equal(high, 3)
    assert.ok(first >= 3 && first <= 5)
    assert.equal(seen.size, 8)
    assert.equal(g.score, count)
    assert.deepEqual(festivals, [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000])
  }
  console.log(distribution)
})
