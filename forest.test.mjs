import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ForestRun,
  dailyRandom,
  dayKey,
  bestKey,
  progress,
  harvest,
  stoke,
  tools,
  labels,
} from './src/forest.mjs'
import { Run, isWood } from './src/game.mjs'
const date = '2026-12-25'
function trace(rule, step = 0.2, day = date) {
  const log = [],
    festivals = [],
    earned = progress(null)
  const g = new ForestRun(dailyRandom('2026-10-10'), (p, g) => {
    if (p === 'hit') harvest(earned, g)
    if (p === 'festival') festivals.push(g.score)
  })
  g.rule = rule
  g.start(day)
  let chain = 0
  for (let i = 0; i < 25000 && g.phase !== 'result' && g.phase !== 'ending'; i++) {
    if (g.phase === 'judge') {
      log.push([g.kind, g.sizeLevel, g.remaining, g.feint])
      if (isWood(g.kind)) {
        chain = 0
        g.advance(step * g.limit)
        g.press()
      } else assert.ok(++chain <= 3)
    }
    g.advance(3000)
    assert.notEqual(g.phase, 'miss')
  }
  return { g, log, festivals, earned }
}
test('日本時間の日付とクラシックの保存先', () => {
  assert.equal(dayKey(Date.parse('2026-12-24T15:00:00Z')), date)
  assert.equal(dayKey(Date.parse('2026-12-24T14:59:59Z')), '2026-12-24')
  assert.equal(bestKey('classic', date), 'best')
  assert.equal(new Set(Object.keys(labels).map((k) => bestKey(k, date))).size, 4)
})
test('元のルールとクラシックで、全ての出現・猶予・得点が一致', () => {
  const a = new Run(dailyRandom(date)),
    b = new ForestRun(dailyRandom(date))
  b.rule = 'classic'
  for (const g of [a, b]) g.start()
  for (let i = 0; i < 5000; i++) {
    for (const g of [a, b]) {
      if (g.phase === 'judge' && isWood(g.kind)) g.press()
      g.advance(9999)
    }
    for (const key of ['phase', 'kind', 'score', 'limit', 'saved']) assert.equal(a[key], b[key])
  }
})
test('日替わりは反応速度で分岐せず100本で完走', () => {
  const a = trace('daily', 0.5),
    b = trace('daily', 0.13)
  assert.deepEqual(a.log, b.log)
  assert.notDeepEqual(a.log, trace('daily', 0.13, '2026-12-26').log)
  assert.ok(a.g.complete)
  assert.equal(a.g.score, 100)
  assert.equal(a.g.critical, 100)
  assert.ok(a.g.ms > b.g.ms)
  assert.deepEqual(a.festivals, [100])
  for (let i = 1; i <= 25; i++)
    assert.ok(trace('daily', 0.24, '2026-06-' + String(i).padStart(2, '0')).g.complete)
})
test('巻き割り3の全種類、御神木、連続見送り、千本の旅', () => {
  const { g, log, festivals, earned } = trace('three')
  for (const k of [
    'gold',
    'crate',
    'nested',
    'giant',
    'sacred',
    'fake',
    'costume',
    'fox',
    'woodBird',
    'blue',
    'owl',
    'chick',
  ])
    assert.ok(
      log.some((x) => x[0] === k),
      k,
    )
  assert.ok(log.some((x) => x[3]))
  assert.equal(log.filter((x) => x[0] === 'sacred').length, 10)
  assert.deepEqual(festivals, [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000])
  assert.equal(g.phase, 'ending')
  assert.equal(earned.level, 5)
  assert.ok(tools.every((t) => t[3](earned)))
  g.advance(6600)
  assert.equal(g.phase, 'feed')
})
test('無心は時間切れなし。途中終了ができる', () => {
  const g = new ForestRun()
  g.rule = 'zen'
  g.start()
  g.advance(900)
  for (let i = 0; i < 40; i++) {
    assert.ok(['log', 'fork'].includes(g.kind))
    g.advance(200)
    g.advance(900000)
    assert.equal(g.phase, 'judge')
    g.press()
    g.advance(100)
    g.advance(310)
  }
  g.finish()
  assert.equal(g.phase, 'result')
  assert.equal(g.score, 40)
  assert.equal(g.critical, 0)
})
test('連打を次の品に持ち越さない。すり替え中も先行入力なし', () => {
  const g = new ForestRun()
  g.start()
  g.queue = [{ kind: 'giant' }, { kind: 'fake', feint: 'log' }, { kind: 'bear', sizeLevel: 1 }]
  g.advance(700)
  g.advance(210)
  for (let i = 0; i < 9; i++) g.press()
  for (let i = 0; i < 5; i++) g.advance(210)
  assert.equal(g.score, 1)
  g.advance(330)
  for (let i = 0; i < 3; i++) {
    g.advance(110)
    g.press()
  }
  assert.equal(g.phase, 'feed')
  g.advance(50)
  assert.equal(g.phase, 'judge')
  g.advance(g.limit)
  g.advance(370)
  g.advance(180)
  g.press()
  g.advance(20)
  assert.equal(g.phase, 'judge')
  g.press()
  g.advance(110)
  assert.equal(g.miss, 'plush')
})
test('村と薪ストーブの保存・解放・破損値の復旧', () => {
  const p = progress('!')
  p.auto = false
  for (let i = 1; i <= 76; i++) harvest(p, { kind: i <= 3 ? 'gold' : 'log', score: i })
  assert.equal(p.heat, 0)
  assert.equal(p.level, 2)
  assert.equal(stoke(p, 5), 5)
  assert.equal(p.heat, 30)
  p.axe = 'katana'
  assert.deepEqual(progress(JSON.stringify(p)), p)
  assert.equal(progress('{"axe":"legend"}').axe, 'basic')
})
