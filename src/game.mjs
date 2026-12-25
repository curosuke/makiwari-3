export const clamp = (v) => Math.max(0, Math.min(1, v))
export const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v))
export const isWood = (kind) =>
  kind === 'log' ||
  kind === 'fork' ||
  kind === 'woodBird' ||
  kind === 'woodBear' ||
  ['crate', 'nested', 'giant', 'sacred', 'costume', 'gold'].includes(kind)
export function windowFor(n) {
  if (n === 0) return 1900
  if (n < 5) return 1220 - (n - 1) * 65
  return Math.max(420, Math.round(735 * Math.exp(-(n - 5) / 20) + 280))
}
// 連続する見送りは3個まで。序盤は必ず薪で始まり、早い段階で最初の1個に会う。
export class Run {
  constructor(random = Math.random, event = () => {}) {
    this.random = random
    this.event = event
    this.reset()
  }
  reset() {
    this.phase = 'title'
    this.age = 0
    this.paused = false
    this.score = 0
    this.saved = 0
    this.kind = 'log'
    this.miss = ''
    this.gap = 0
    this.chain = 0
    this.tutorial = 0
    this.wait = 0
    this.limit = windowFor(0)
    this.buffer = false
    this.times = []
  }
  change(phase) {
    this.phase = phase
    this.age = 0
    this.event(phase, this)
  }
  start() {
    this.reset()
    this.wait = 3 + Math.floor(this.random() * 3)
    this.change('ready')
  }
  next() {
    const r = this.random
    if (this.wait === 0) {
      this.chain++
      this.gap = 0
      const count = this.score
      const firstPair = count >= 8 && this.tutorial === 0
      const extra =
        this.chain === 1 ? count >= 7 && r() < 0.25 : this.chain === 2 && count >= 28 && r() < 0.17
      this.wait = firstPair || extra ? 0 : 1 + Math.floor(r() * (count >= 24 ? 5 : 6))
      if (firstPair) this.tutorial = 1
      const set = count >= 10 ? ['blue', 'chick', 'owl', 'bear', 'bear'] : ['blue', 'chick']
      this.kind = firstPair ? 'bear' : set[Math.floor(r() * set.length)]
    } else {
      this.gap++
      this.chain = 0
      this.wait--
      this.kind = 'log'
      if (this.tutorial === 1 && this.score >= 12) {
        this.kind = 'woodBear'
        this.tutorial = 2
      } else if (this.tutorial === 2 && this.score >= 17) {
        this.kind = 'woodBird'
        this.tutorial = 3
      } else if (this.score > 17 && r() < 0.27)
        this.kind = ['woodBird', 'woodBear', 'fork'][Math.floor(r() * 3)]
    }
    this.limit = windowFor(this.score)
    this.buffer = false
    this.change('feed')
  }
  fail(why) {
    this.miss = why
    this.change('miss')
  }
  press() {
    if (this.paused) return
    if (this.phase === 'feed' && this.age >= 90) {
      this.buffer = true
      return
    }
    if (this.phase !== 'judge') return
    if (!isWood(this.kind)) {
      this.wrongTime = this.age
      this.change('oops')
      return
    }
    this.times.push(Math.round(this.age))
    this.change('swing')
  }
  // 計時の基準は画面に置き終えた時点。1フレーム遅れてもその分の猶予を奪わない。
  advance(ms) {
    if (this.paused) return
    this.age += ms
    switch (this.phase) {
      case 'ready':
        if (this.age >= 650) this.next()
        break
      case 'feed':
        if (this.age >= 190) {
          this.change('judge')
          if (this.buffer) this.press()
        }
        break
      case 'judge':
        if (this.age >= this.limit) {
          if (isWood(this.kind)) this.fail('late')
          else {
            this.saved++
            this.change('fly')
          }
        }
        break
      case 'swing':
        if (this.age >= 95) {
          this.score++
          this.change('hit')
        }
        break
      case 'oops':
        if (this.age >= 95) this.fail('plush')
        break
      case 'hit':
        if (this.age >= 310) {
          if (this.score % 100 === 0) this.change('festival')
          else this.next()
        }
        break
      case 'festival':
        if (this.age >= 2700) this.next()
        break
      case 'fly':
        if (this.age >= 360) this.next()
        break
      case 'miss':
        if (this.age >= (this.miss === 'plush' ? 1150 : 720)) this.change('result')
        break
    }
  }
}
