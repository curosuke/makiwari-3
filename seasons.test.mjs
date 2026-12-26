import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const gl = process.argv.includes('--gl')
const dir = 'gallery/forest/' + (gl ? 'gl' : 'lite')
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--mute-audio',
    ...(gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl']),
  ],
})
const errors = []
try {
  const view = await browser.newPage({
    locale: 'ja-JP',
    viewport: { width: 390, height: 648 },
    isMobile: true,
    hasTouch: true,
  })
  view.setDefaultTimeout(40000)
  view.on('pageerror', (e) => errors.push(e.message))
  view.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 180))
  })
  // 単体版は順位表を開いてもログインや外部通信を要求しない。
  await view.route(/^https?:/, (route) => {
    errors.push('単体版からの外部通信 ' + new URL(route.request().url()).origin)
    return route.abort()
  })
  const $ = (s) => view.locator('#' + s)
  const snap = async (name) => {
    await view.screenshot({
      path: dir + '/' + name + '.jpg',
      type: 'jpeg',
      quality: 92,
      animations: 'disabled',
    })
  }
  const size = (width, height) => view.setViewportSize({ width, height })
  const open = async (look) => {
    await view.goto(new URL('./preview.html', import.meta.url).href + '?skin=' + look)
    await $('loading').waitFor({ state: 'hidden' })
    assert.equal(await $('game').getAttribute('data-renderer'), gl ? 'webgl' : 'canvas')
    assert.equal(await view.locator('#looks button[aria-pressed="true"]').getAttribute('data-look'), look)
    await view.evaluate(() => qa.freeze())
  }
  const show = async (kind, score = 12, phase = 'judge', age = 205, extra = {}) => {
    await view.evaluate(
      ({ kind, score, phase, age, extra }) => {
        Object.assign(
          qa.g,
          {
            score,
            limit: 800,
            remaining: 1,
            feint: '',
            sizeLevel: 0,
            times: [250],
            miss: '',
            queue: [],
            axe: 'basic',
            perfect: false,
          },
          extra,
        )
        qa.show(phase, kind, age, 2.4 + age / 1000)
      },
      { kind, score, phase, age, extra },
    )
  }
  for (const look of ['classic', 'real']) {
    await size(390, 648)
    await open(look)
    await snap(look + '-home')
    await $('help').tap()
    await $('moreGuide').tap()
    await snap(look + '-guide')
    await $('ok').tap()
    await $('chooseRule').tap()
    await snap(look + '-rules')
    await view.locator('#rulesList [data-rule="classic"]').tap()
    assert.equal(await $('game').getAttribute('data-rule'), 'classic')
    await $('chooseRule').tap()
    await view.locator('#rulesList [data-rule="three"]').tap()
    await view.evaluate(() => {
      Object.assign(qa.home, { level: 4, heat: 84, total: 625, fired: 124, gold: 5, auto: false })
      qa.draw()
    })
    await $('village').tap()
    await snap(look + '-lodge')
    await $('burn').tap()
    assert.equal(await view.evaluate(() => qa.home.heat), 100)
    await view.locator('[data-axe="katana"]').tap()
    assert.equal(await view.evaluate(() => qa.g.axe), 'katana')
    await $('lodgeClose').tap()
    await view.evaluate(() => qa.draw())
    await snap(look + '-village')
    await $('leaders').tap()
    await $('ranking').waitFor()
    await view.locator('.rankFeedback').filter({ hasText: /オフライン版|公開版/ }).waitFor()
    await snap(look + '-rank')
    await view.locator('.rankHead button').click()
    await size(960, 540)
    for (const [kind, n, tool] of [
      ['log', 1, 'basic'],
      ['crate', 4, 'katana'],
      ['giant', 5, 'stone'],
      ['costume', 8, 'basic'],
      ['fake', 12, 'basic'],
      ['fox', 25, 'basic'],
      ['gold', 100, 'gold'],
      ['nested', 200, 'basic'],
      ['woodBear', 300, 'basic'],
      ['woodBird', 400, 'legend'],
      ['sacred', 499, 'gold'],
      ['log', 500, 'legend'],
    ]) {
      await show(kind, n, 'judge', 220, {
        axe: tool,
        remaining: kind === 'giant' ? 3 : kind === 'sacred' ? 5 : 1,
      })
      await snap(look + '-' + kind + n)
    }
    await show('nested', 20, 'hit', 219, { queue: [{ kind: 'nested', sizeLevel: 1 }] })
    await snap(look + '-inside')
    await show('fox', 26, 'miss', 193, { miss: 'plush' })
    await snap(look + '-dodge')
    if (look === 'classic') {
      for (const [n, phase, a] of [
        [0, 'feed', 80],
        [1, 'feed', 170],
        [2, 'feed', 240],
        [3, 'feed', 365],
        [4, 'judge', 15],
      ]) {
        await show('fake', 32, phase, a, { feint: 'log' })
        await snap('feint-' + n)
      }
      for (const age of [0, 32, 64, 118, 165, 210, 264, 304]) {
        await show('nested', 36, 'hit', age, { queue: [{ kind: 'woodBear', sizeLevel: 1 }] })
        await snap('open-' + age)
      }
    }
    await show('giant', 28, 'dent', 62, { remaining: 1 })
    await snap(look + '-dent')
    await show('gold', 100, 'festival', 1200)
    await snap(look + '-party')
    await size(390, 648)
    await show('sacred', 1000, 'ending', 950)
    await snap(look + '-ending')
    await show('log', 12, 'hit', 92, { perfect: true })
    await snap(look + '-critical')
    if (!gl) {
      await size(320, 568)
      await show('log', 0, 'title')
      await snap(look + '-narrow')
      await size(568, 320)
      await snap(look + '-wide')
      await size(1280, 720)
      await snap(look + '-desk')
    }
    console.log(look, '新しい薪・斧・季節・村を確認')
  }
  if (!gl) {
    await size(375, 648)
    await open('classic')
    await view.evaluate(() => {
      qa.live()
    })
    await $('chooseRule').tap()
    await view.locator('#rulesList [data-rule="zen"]').tap()
    await $('start').tap()
    await view.locator('[data-mode="judge"]').waitFor()
    await view.touchscreen.tap(180, 360)
    await view.waitForFunction(() => qa.g.score === 1)
    await $('pause').tap()
    await $('finishZen').tap()
    await $('results').waitFor()
    await snap('zen')
    await $('back').tap()
    await $('chooseRule').tap()
    await view.locator('#rulesList [data-rule="daily"]').tap()
    await $('start').tap()
    await view.locator('[data-mode="judge"]').waitFor()
    await view.touchscreen.tap(180, 360)
    await view.waitForFunction(() => qa.g.score === 1)
    await $('results').waitFor()
    await snap('daily')
    await $('postRank').tap()
    await view.locator('.rankFeedback').filter({ hasText: /オフライン版|公開版/ }).waitFor()
    assert.match(await view.locator('.rankInfo').innerText(), /1本/)
    assert.equal(await view.locator('#submitRank, #nickname').count(), 0)
    await snap('entry')
    await view.locator('.rankHead button').tap()
    await $('shareOpen').tap()
    await $('sharePicture').waitFor()
    await snap('share')
    assert.match(await $('rawText').inputValue(), /今日の100本/)
    await $('shareClose').tap()
    await $('back').tap()
    await view.reload()
    await $('loading').waitFor({ state: 'hidden' })
    assert.equal(await $('game').getAttribute('data-rule'), 'daily')
    assert.equal(await $('record').textContent(), '1')
    await view.evaluate(() => localStorage.setItem('maki3.best', '17'))
    await $('chooseRule').tap()
    await view.locator('#rulesList [data-rule="classic"]').tap()
    assert.equal(await $('record').textContent(), '17')
    await $('chooseRule').tap()
    await view.locator('#rulesList [data-rule="three"]').tap()
    await view.evaluate(() => {
      qa.freeze()
      qa.g.start()
      qa.g.advance(700)
      qa.g.advance(200)
      qa.g.advance(950)
      qa.g.press()
      qa.g.advance(120)
      qa.draw()
    })
    assert.equal(await view.evaluate(() => qa.g.critical), 1)
    await view.evaluate(() => {
      qa.g.queue = [{ kind: 'giant' }]
      qa.g.next()
      qa.g.advance(200)
      qa.draw()
    })
    for (let i = 0; i < 3; i++) await view.touchscreen.tap(185, 302)
    await view.evaluate(() => {
      for (let i = 0; i < 5; i++) qa.advance(200)
    })
    assert.equal(await view.evaluate(() => qa.g.score), 2)
    await view.evaluate(() => {
      qa.g.queue = [{ kind: 'fox' }]
      qa.g.next()
      qa.advance(200)
      qa.g.press()
      qa.advance(110)
      qa.advance(1200)
    })
    await $('results').waitFor()
    assert.match(await $('reason').textContent(), /キツネ/)
    await $('back').tap()
    await view.evaluate(() => {
      qa.choose('daily')
      qa.g.start()
      qa.g.score = 99
      qa.g.queue = [{ kind: 'log' }]
      qa.g.next()
      qa.advance(200)
      qa.g.press()
      qa.advance(110)
      qa.advance(320)
      qa.advance(2700)
    })
    await $('results').waitFor()
    await snap('daily-finish')
    assert.equal(await $('total').textContent(), '100')
    await $('back').tap()
    await view.evaluate(() => {
      qa.choose('three')
      qa.g.start()
      qa.g.score = 999
      qa.g.next()
      qa.g.advance(200)
      for (let i = 0; i < 5; i++) {
        qa.g.press()
        qa.g.advance(100)
        if (i < 4) qa.g.advance(180)
      }
      qa.advance(320)
      qa.advance(2700)
    })
    await $('finale').waitFor()
    assert.ok(await view.evaluate(() => qa.home.ending))
    await size(1280, 720)
    await view.evaluate(() => {
      qa.g.reset()
      qa.g.axe = 'basic'
      Object.assign(qa.home, { total: 0, level: 0, heat: 0 })
      qa.show('title', 'log', 0, 1.9)
    })
    await view.screenshot({ path: dir + '/cover.png', animations: 'disabled' })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
