// GitHub Pages の更新を待ち、配信されている実ファイルでタッチ操作を確認する。
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

const base = 'https://curosuke.github.io/makiwari-3/'
const expected = readFileSync('docs/index.html', 'utf8').replaceAll('\r\n', '\n')
let address
for (let i = 0; i < 24; i++) {
  const url = base + '?version=' + (process.env.GITHUB_SHA || 'test') + '-' + i
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) })
    if (response.ok && (await response.text()).replaceAll('\r\n', '\n') === expected) {
      address = url
      break
    }
  } catch {}
  await wait(10000)
}
assert.ok(address, '今回のHTMLと配信内容がまだ一致しません')
console.log('配信ファイルが一致しました')
mkdirSync('gallery/live', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--disable-webgl', '--mute-audio'],
})
try {
  const p = await browser.newPage({
    locale: 'ja-JP',
    viewport: { width: 390, height: 648 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  // 本番にはテスト記録を登録しない。
  await p.route('**/api/finish*', (route) => {
    errors.push('意図しない記録送信')
    return route.abort()
  })
  const item = (id) => p.locator('#' + id)
  const selected = () => p.locator('#looks button[aria-pressed="true"]').getAttribute('data-look')
  const ready = () => item('loading').waitFor({ state: 'hidden' })
  const snap = (file) => p.screenshot({ path: 'gallery/live/' + file + '.png', animations: 'disabled' })
  await p.goto(address)
  await ready()
  assert.equal(await item('game').getAttribute('data-rule'), 'three')
  assert.equal(await p.title(), '薪割り３')
  assert.equal(await p.locator('meta[property="og:title"]').getAttribute('content'), '薪割り３')
  assert.equal(await p.locator('h1').getAttribute('aria-label'), '薪割り３')
  assert.equal(await item('ruleText').innerText(), '薪割り３')
  assert.ok(await item('logo').isVisible())
  assert.equal(await selected(), 'classic')
  await snap('mobile')
  await p.locator('#looks button[data-look="real"]').tap()
  await ready()
  assert.equal(await selected(), 'real')
  assert.equal(await item('game').getAttribute('data-skin'), 'real')
  assert.ok(await item('logo').isVisible())
  assert.equal(await item('ruleText').innerText(), '薪割り３')
  await snap('mobile-real')
  await item('help').tap()
  await item('moreGuide').tap()
  await snap('guide')
  await item('ok').tap()
  for (const rule of ['classic', 'zen', 'daily', 'three']) {
    await item('chooseRule').tap()
    await p.locator('#rulesList [data-rule="' + rule + '"]').tap()
    await item('start').tap()
    await p.locator('[data-mode="judge"]').waitFor()
    await p.touchscreen.tap(190, 345)
    await p.waitForFunction(() => document.getElementById('score').textContent === '1')
    assert.ok(await item('looks').isHidden())
    await item('pause').tap()
    await item('back').tap()
    assert.equal(await item('record').textContent(), '1')
    console.log(rule, '得点・終了・記録 OK')
  }
  await item('village').tap()
  assert.match(await item('stock').textContent(), /3本/)
  await item('lodgeClose').tap()
  await item('leaders').tap()
  await item('ranking').waitFor()
  await p.locator('#ranking .rankFoot button:not([disabled])').waitFor()
  assert.equal(await p.locator('#nickname, #submitRank').count(), 0)
  const count = await p.locator('#ranking li').count()
  assert.ok(count <= 20)
  if (!count) assert.ok((await p.locator('.rankFeedback').innerText()).trim())
  console.log('順位表', count, '件', await p.locator('.rankFeedback').innerText())
  await p.locator('.rankHead button').tap()
  await p.reload()
  await ready()
  assert.equal(await item('game').getAttribute('data-skin'), 'real')
  assert.equal(await selected(), 'real')
  await item('language').tap()
  await snap('languages')
  await Promise.all([
    p.waitForURL((url) => url.searchParams.get('lang') === 'en'),
    p.locator('#langList [data-lang="en"]').tap(),
  ])
  await ready()
  assert.equal(await p.title(), 'Log Splitter 3')
  assert.equal(await item('start').innerText(), 'Play')
  assert.equal(await selected(), 'real')
  assert.equal(await item('record').textContent(), '1')
  assert.ok(await item('logo').isVisible())
  await snap('english')
  console.log('英語切替・ロゴ表示・スキンと得点保持 OK')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
