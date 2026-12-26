import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
const prefix = process.argv[2] || 'v4',
  mode = process.argv[3] || 'all'
mkdirSync(prefix, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: process.argv.includes('--lite')
    ? ['--disable-webgl']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const p = await browser.newPage({ locale: 'ja-JP', viewport: { width: 1120, height: 630 } })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto(pathToFileURL('preview.html').href)
  await p.waitForFunction(() => window.qa, {}, { timeout: 16000 })
  await p.evaluate(() => window.qa.freeze())
  async function shoot(name, phase, kind = 'log', score = 0, age = 218, sz, clip) {
    if (sz) await p.setViewportSize({ width: sz[0], height: sz[1] })
    if (phase)
      await p.evaluate(
        ([phase, kind, score, age]) => {
          Object.assign(qa.g, {
            score,
            miss: phase === 'miss' ? 'plush' : '',
            times: [206],
            limit: score > 31 ? 420 : 900,
          })
          qa.show(phase, kind, age, 1.36 + age * 0.001)
        },
        [phase, kind, score, age],
      )
    await p.screenshot({ path: prefix + '/' + name + '.png', clip, animations: 'disabled' })
  }
  if (mode === 'all' || mode === 'main') {
    await shoot('main', 'title')
    await p.locator('#help').click()
    await shoot('help')
    await p.locator('#ok').click()
    await shoot('game', 'judge', 'woodBear', 47, 119)
    await shoot('event', 'festival', 'log', 100, 770)
    await shoot('miss', 'miss', 'bear', 68, 260)
    await shoot('hit', 'hit', 'log', 66, 53)
    await shoot('phone', 'title', 'log', 0, 10, [390, 844])
    await shoot('event-tall', 'festival', 'woodBird', 100, 980)
    await shoot('bear-tall', 'judge', 'bear', 73, 170)
  }
  if (mode === 'all' || mode === 'details') {
    const crop = { x: 668, y: 324, width: 584, height: 468 }
    for (const kind of ['log', 'blue', 'chick', 'bear', 'owl', 'woodBird', 'woodBear', 'fork']) {
      await shoot('target-' + kind, 'judge', kind, 56, 217, [1920, 1080], crop)
    }
  }
  if (mode === 'all' || mode === 'sizes') {
    for (const [w, h] of [
      [320, 568],
      [812, 375],
      [768, 1024],
      [880, 860],
      [1024, 768],
      [1536, 640],
    ]) {
      await shoot('title' + w, 'title', 'log', 0, 100, [w, h])
      await shoot('play' + w, 'judge', 'woodBird', 94, 134)
    }
  }
  if (mode === 'all' || mode === 'action') {
    await p.setViewportSize({ width: 896, height: 504 })
    let i = 0
    for (const kind of ['log', 'blue'])
      for (const [phase, ages] of Object.entries({
        feed: [15, 65, 104, 150, 186],
        judge: [36, 100, 220],
        swing: [42, 76, 92],
        hit: [1, 19, 37, 58, 83, 116, 145, 178, 209, 236, 252, 254, 275, 303],
      })) {
        for (let a of ages) {
          const actual =
            kind === 'blue' ? (phase === 'swing' ? 'oops' : phase === 'hit' ? 'miss' : phase) : phase
          await shoot(
            'f' + String(i++).padStart(2, '0'),
            actual,
            kind,
            phase === 'hit' && kind === 'log' ? 29 : 28,
            a,
          )
        }
      }
  }
} finally {
  await browser.close()
  if (errors.length) {
    console.error(errors)
    process.exitCode = 1
  }
}
