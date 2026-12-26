import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
const release = process.argv.includes('--release'),
  folder = release ? 'final-check' : 'test'
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
})
const url = pathToFileURL(release ? 'dist/index.html' : 'preview.html').href
const errors = []
async function make(width, height, touch = false) {
  const p = await browser.newPage({ locale: 'ja-JP', viewport: { width, height }, hasTouch: touch, isMobile: touch })
  p.setDefaultTimeout(20000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('外部リクエスト ' + req.url())
  })
  await p.goto(url)
  await p.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await p.locator('#game').getAttribute('data-renderer'), 'webgl')
  return p
}
try {
  const p = await make(960, 540)
  const key = (s) => p.keyboard.press(s),
    click = (s) => p.locator('#' + s).click()
  const mode = (phase) => p.waitForFunction((s) => document.querySelector('main').dataset.mode === s, phase)
  const shot = async (name, page = p) => page.screenshot({ path: folder + '/' + name + '.png' })
  await click('help')
  await p.locator('#yes').evaluate((el) => el.decode())
  await click('ok')
  await click('audio')
  assert.equal(await p.locator('#audio').getAttribute('aria-label'), '音を出す')
  await p.reload()
  await p.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await p.locator('#audio').getAttribute('aria-label'), '音を出す')
  await click('audio')
  await click('start')
  await mode('judge')
  await key('Escape')
  assert.ok(await p.locator('#sheet').isVisible())
  await shot('pause')
  await key('Escape')
  await p.locator('#sheet').waitFor({ state: 'hidden' })
  await key('Space')
  await mode('hit')
  assert.equal(await p.locator('#score').textContent(), '1')
  await mode('judge')
  await p.mouse.click(480, 290)
  await mode('hit')
  await mode('result')
  assert.equal(await p.locator('#total').textContent(), '2')
  await shot('result')
  await click('shareOpen')
  await p.locator('#sharePicture').waitFor()
  const links = await p.evaluate(() => ['postX', 'postLine'].map((id) => document.getElementById(id).href))
  assert.equal(new URL(links[0]).host, 'x.com')
  assert.equal(new URL(links[1]).host, 'line.me')
  for (const link of links) {
    const text = new URL(link).searchParams.get('text')
    assert.ok(text.includes('2本') && text.includes('#薪割り３') && !text.includes('file:'))
  }
  await shot('share')
  const ready = p.waitForEvent('download')
  await click('saveCard')
  await (await ready).saveAs(folder + '/card.png')
  await click('shareClose')
  await click('ok')
  await mode('judge')
  assert.equal(await p.locator('#score').textContent(), '0')
  await click('pause')
  await click('back')
  await mode('title')
  assert.equal(await p.locator('#record').textContent(), '2')
  await p.reload()
  await p.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await p.locator('#record').textContent(), '2')
  console.log('キーボード・クリック・停止・再挑戦・保存・共有画像 OK')
  await click('start')
  await mode('judge')
  await key('Space')
  await mode('hit')
  await mode('judge')
  await p
    .locator('#play')
    .evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await p.locator('#game[data-renderer="canvas"]').waitFor()
  await p.locator('#sheet').waitFor()
  assert.equal(await p.locator('#score').innerText(), '1')
  await click('ok')
  await p.mouse.click(480, 290)
  await mode('hit')
  assert.equal(await p.locator('#score').innerText(), '2')
  console.log('WebGL 喪失からの切替・記録維持・クリック再開 OK')
  await p.close()
  const m = await make(390, 844, true)
  const tap = (sel) => m.locator('#' + sel).tap()
  const until = (phase) => m.waitForFunction((s) => document.querySelector('main').dataset.mode === s, phase)
  await tap('start')
  let seen = 0,
    round = 0
  while (round++ < 15) {
    await until('judge')
    if (!release) {
      const kind = await m.evaluate(() => qa.g.kind)
      if (kind !== 'log' && seen++ === 0) {
        await until('fly')
        console.log('タッチ見送り OK')
        continue
      }
    }
    await m.touchscreen.tap(186, 682)
    await m.waitForFunction(() =>
      ['oops', 'miss', 'hit', 'result'].includes(document.querySelector('main').dataset.mode),
    )
    if ((await m.locator('main').getAttribute('data-mode')) !== 'hit') break
  }
  await until('result')
  const total = Number(await m.locator('#total').textContent())
  assert.ok(total >= 3)
  assert.match(await m.locator('#reason').innerText(), /ぬいぐるみ/)
  await shot('phone-result', m)
  await tap('shareOpen')
  await m.locator('#sharePicture').waitFor()
  await shot('phone-share', m)
  console.log('スマホ相当のタッチ操作・誤打・シェア画面 OK', total)
  await m.close()
} finally {
  await browser.close()
  if (errors.length) {
    console.error(errors.slice(0, 4))
    process.exitCode = 1
  }
}
