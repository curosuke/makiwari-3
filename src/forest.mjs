import { Run, isWood, windowFor } from './game.mjs'
import { v } from './lang-village.mjs'
export { modes as labels } from './i18n.mjs'
export const dayKey = (date = Date.now()) => new Date(+date + 9 * 3600000).toISOString().slice(0, 10)
export const bestKey = (rule, day) =>
  rule === 'classic' ? 'best' : rule === 'daily' ? 'daily.' + day : 'best.' + rule

// 日替わり専用の乱数。演出や入力速度には一切依存しない。
export function dailyRandom(day) {
  let seed = (Number(day.replaceAll('-', '')) ^ 0x6942e3b1) >>> 0
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const village = /* @__PURE__ */ (() => [
  [0, v('clearing')],
  [10, v('cabin')],
  [50, v('mill')],
  [150, v('inn')],
  [400, v('hamlet')],
  [1000, v('town')],
])()
export const tools = /* @__PURE__ */ (() => [
  ['basic', v('basic'), v('starter'), () => true],
  ['stone', v('stone'), v('total', 15), (p) => p.total >= 15],
  ['katana', v('katana'), v('total', 75), (p) => p.total >= 75],
  ['gold', v('gold'), v('goldCount', 3), (p) => p.gold >= 3],
  ['legend', v('legend'), v('oneRun'), (p) => p.ending],
])()
const number = (v) => (Number.isSafeInteger(v) && v > 0 ? Math.min(v, 1e9) : 0)
export function progress(raw) {
  let obj
  try {
    obj = JSON.parse(raw)
  } catch {}
  const total = number(obj?.total)
  const p = {
    total,
    gold: Math.min(total, number(obj?.gold)),
    fired: Math.min(total, number(obj?.fired)),
    ending: obj?.ending === true,
    heat: Math.min(100, number(obj?.heat)),
    level: 0,
    axe: 'basic',
    auto: obj?.auto !== false,
  }
  p.level = village.filter(([min]) => total >= min).length - 1
  if (tools.some(([id, , , available]) => id === obj?.axe && available(p))) p.axe = obj.axe
  return p
}
export function stoke(p, n) {
  const add = Math.min(n, p.total - p.fired, Math.ceil((100 - p.heat) / 6))
  if (add <= 0) return 0
  p.fired += add
  p.heat = Math.min(100, p.heat + 6 * add)
  return add
}
export function harvest(p, g) {
  const before = tools.map((t) => t[3](p))
  const notices = []
  p.total++
  p.heat = Math.max(0, p.heat - 2)
  if (p.auto && p.heat <= 94) stoke(p, 1)
  if (g.kind === 'gold') p.gold++
  if (g.score === 1000) p.ending = true
  if (village[p.level + 1]?.[0] <= p.total) notices.push(v('built', village[++p.level][1]))
  tools.forEach((t, i) => {
    if (!before[i] && t[3](p)) notices.push(v('earned', t[1]))
  })
  return notices
}

export const band = [0.43, 0.61]
const single = (kind) => ({ kind })
// 1つの薪から複数回の判断を引き出す。入れ子とフェイントを同時には出さない。
function order(kind, r, feint = '') {
  const item = { kind, feint }
  if (kind === 'crate') return [item, { kind: r() < 0.5 ? 'log' : 'chick', sizeLevel: 1 }]
  if (kind === 'nested') {
    if (r() < 0.24) return [item, { kind: 'fake', sizeLevel: 1 }]
    return [item, { kind: 'nested', sizeLevel: 1 }, { kind: r() < 0.5 ? 'woodBear' : 'bear', sizeLevel: 2 }]
  }
  return [item]
}
const lessons = [
  'log',
  'log',
  'fork',
  'blue',
  'log',
  'crate',
  'giant',
  'bear',
  'bear',
  'woodBear',
  'fake',
  'costume',
  'fox',
  'nested',
  'owl',
  'woodBird',
  'feint',
  'gold',
]
export class ForestRun extends Run {
  constructor(random, event) {
    super(random, event)
    this.source = random ?? Math.random
    this.rule = 'three'
    this.axe = 'basic'
  }
  reset() {
    super.reset()
    this.queue = []
    this.turn = 0
    this.perfect = false
    this.critical = 0
    this.remaining = 1
    this.sizeLevel = 0
    this.feint = ''
    this.taps = 0
    this.ms = 0
    this.wrongTime = 0
    this.lastSacred = 0
    this.complete = false
    this.honors = []
    this.day = dayKey()
    this.golden = 0
  }
  start(day = dayKey()) {
    if (this.rule === 'classic') {
      this.random = this.source
      super.start()
      this.day = day
      return
    }
    this.reset()
    this.day = day
    this.random = this.rule === 'daily' ? dailyRandom(day) : this.source
    this.change('ready')
  }
  supply() {
    const r = this.random
    const pick = (items) => items[Math.floor(r() * items.length)]
    if (this.rule === 'zen') return [single(pick(['log', 'log', 'log', 'fork', 'fork']))]
    const n = ++this.turn
    let kind
    if (n <= lessons.length && ((this.rule !== 'daily' && !this.experienced) || n <= 3)) kind = lessons[n - 1]
    else if (this.chain < 3 && (this.chain > 0 ? r() < 0.31 : this.gap >= 6 || r() < 0.235)) {
      kind = pick(['bear', 'blue', 'fake', 'owl', 'chick', 'fox', 'fake', 'bear'])
    } else {
      kind = pick([
        'log',
        'fork',
        'woodBear',
        'woodBird',
        'log',
        'log',
        'log',
        'costume',
        'giant',
        'nested',
        'crate',
        'fork',
        'woodBear',
      ])
      if (r() < 0.044) kind = 'gold'
    }
    if (kind === 'feint') return order('bear', r, 'log')
    const swap =
      (n > lessons.length || (n > 4 && (this.experienced || this.rule === 'daily'))) &&
      !['nested', 'crate'].includes(kind) &&
      r() < 0.15
    return order(kind, r, swap ? (isWood(kind) ? 'bear' : 'log') : '')
  }
  next() {
    if (this.rule === 'classic') return super.next()
    // 500本目そのものが御神木。前の薪の中身は、直後に改めて登場。
    if (this.rule === 'three' && this.score % 500 === 499 && this.lastSacred !== this.score + 1) {
      this.queue.unshift(single('sacred'))
      this.lastSacred = this.score + 1
    }
    if (!this.queue.length) this.queue = this.supply()
    const item = this.queue.shift()
    this.kind = item.kind
    this.feint = item.feint || ''
    this.sizeLevel = item.sizeLevel || 0
    this.perfect = false
    this.remaining = this.kind === 'sacred' ? 5 : this.kind === 'giant' ? 3 : 1
    this.taps = 0
    this.buffer = false
    if (isWood(this.kind)) {
      this.chain = 0
      this.gap++
    } else {
      this.chain++
      this.gap = 0
    }
    this.limit =
      this.rule === 'zen' ? Infinity : Math.max(this.remaining > 1 ? 1120 : 550, windowFor(this.score) + 90)
    this.change('feed')
  }
  press() {
    if (this.rule === 'classic') return super.press()
    if (this.paused) return
    if (this.phase === 'feed') {
      // すり替えや中身が見えない段階の操作で失敗させない。
      if (!this.feint && !this.sizeLevel && this.age >= 105) this.buffer = true
      return
    }
    if (this.phase === 'swing' || this.phase === 'dent') {
      // 大きな薪だけ、振りかぶり・反動中の入力を残り回数まで受け付ける。
      this.taps = Math.min(Math.max(0, this.remaining - (this.phase === 'swing' ? 1 : 0)), this.taps + 1)
      return
    }
    if (this.phase !== 'judge') return
    if (isWood(this.kind)) {
      this.ms += Math.round(this.age)
      const f = this.age / this.limit
      this.perfect = this.remaining === 1 && f >= band[0] && f <= band[1] && this.rule !== 'zen'
    }
    super.press()
  }
  finish() {
    this.complete = true
    this.miss = ''
    this.change('result')
  }
  advance(ms) {
    if (this.paused) return
    if (this.rule === 'classic') return super.advance(ms)
    switch (this.phase) {
      case 'feed':
        this.age += ms
        if (this.age >= (this.feint ? 380 : 190)) {
          this.change('judge')
          if (this.buffer) this.press()
        }
        return
      case 'swing':
        this.age += ms
        if (this.age >= 95) {
          if (this.remaining > 1) {
            this.remaining--
            this.change('dent')
          } else {
            this.score++
            if (this.kind === 'gold') this.golden++
            if (this.perfect) this.critical++
            this.change('hit')
          }
        }
        return
      case 'dent':
        this.age += ms
        if (this.age >= 180) {
          this.limit = 980
          this.change('judge')
          if (this.taps > 0) {
            this.taps--
            this.press()
          }
        }
        return
      case 'hit':
        return super.advance(ms * (this.perfect && this.age < 180 ? 0.48 : 1))
      case 'festival':
        this.age += ms
        if (this.age >= 2700) {
          if (this.rule === 'daily' && this.score === 100) return this.finish()
          if (this.score === 1000) return this.change('ending')
          this.next()
        }
        return
      case 'ending':
        this.age += ms
        if (this.age >= 6500) this.next()
        return
    }
    super.advance(ms)
  }
}
