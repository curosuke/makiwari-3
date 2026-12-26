// node skin.test.mjs [--preview | --live] [--gl]
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const gl = process.argv.includes('--gl')
const live = process.argv.includes('--live')
const local = process.argv.includes('--preview') ? './preview.html' : './dist/index.html'
const url = live ? 'https://curosuke.github.io/makiwari-3/' : new URL(local, import.meta.url).href
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'chrome',
  headless: true,
  args: [
    '--mute-audio',
    ...(gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl']),
  ],
})
const page = await browser.newPage({ locale: 'ja-JP', viewport: { width: 960, height: 540 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text().slice(0, 180))
})
const find = (id) => page.locator('#' + id)
const click = (id) => find(id).click()
const phase = (mode) => page.locator('#game[data-mode="' + mode + '"]').waitFor()
const choice = (skin) => page.locator('#looks button[data-look="' + skin + '"]')

async function ready(skin, best, muted) {
  await find('loading').waitFor({ state: 'hidden' })
  await phase('title')
  assert.equal(await find('game').getAttribute('data-renderer'), gl ? 'webgl' : 'canvas')
  assert.equal(await find('game').getAttribute('data-skin'), skin)
  assert.ok(await find('looks').isVisible())
  assert.equal(await page.locator('#looks button[aria-pressed="true"]').getAttribute('data-look'), skin)
  assert.equal(await page.locator('#looks button[aria-pressed="false"]').count(), 1)
  assert.equal(await page.locator('dialog[open]').count(), 0)
  assert.equal(await find('record').innerText(), String(best))
  assert.equal(await find('audio').getAttribute('aria-label'), muted ? '音を出す' : '音を消す')
}

// WebGL の描画バッファはフレーム終了時に消えるので、表示面を撮って比較する。
// タイトル・共有画像ともロゴと操作パネルを避け、薪のある中央の帯だけを採取する。
async function sample(selector) {
  const source =
    selector ||
    'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 95 })).toString('base64')
  return page.evaluate(async (input) => {
    const image = input.startsWith('#') ? document.querySelector(input) : new Image()
    if (!input.startsWith('#')) image.src = input
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 96
    canvas.height = 54
    const c = canvas.getContext('2d')
    c.imageSmoothingQuality = 'high'
    c.drawImage(image, 0, 0, 96, 54)
    return Array.from(c.getImageData(0, 16, 96, 24).data)
  }, source)
}

function difference(a, b, left = 0, right = 96) {
  let delta = 0
  for (let y = 0; y < 24; y++)
    for (let x = left; x < right; x++)
      for (let i = (96 * y + x) * 4, end = i + 3; i < end; i++) delta += Math.abs(a[i] - b[i])
  return delta / ((right - left) * 24 * 3)
}

async function play(skin, count, muted) {
  const background = await sample('#scenery img')
  const screen = await sample()
  assert.ok(difference(screen, background, 45, 51) > 15, 'タイトルに薪がありません ' + skin)
  const before = await page.evaluate(() => window.sampleStarts)
  await click('start')
  for (let i = 0; i < count; i++) {
    await phase('judge')
    if (i === 0) await page.mouse.click(480, 270)
    else await page.keyboard.press('Space')
    await phase('hit')
    assert.equal(await find('score').textContent(), String(i + 1))
  }
  await phase('result')
  assert.ok(await find('looks').isHidden())
  assert.equal(await find('total').innerText(), String(count))
  const sounds = (await page.evaluate(() => window.sampleStarts)) - before
  assert.ok(muted ? sounds === 0 : sounds > 0, 'ミュートと効果音の不一致 ' + skin)
  await click('shareOpen')
  await find('sharePicture').waitFor()
  const card = await sample('#sharePicture')
  assert.deepEqual(
    await find('sharePicture').evaluate((img) => [img.naturalWidth, img.naturalHeight]),
    [1440, 810],
  )
  assert.ok(difference(card, background, 45, 51) > 15, '共有画像に薪がありません ' + skin)
  assert.ok(difference(card, screen) < 20, '共有画像のスキンが異なります ' + skin)
  assert.equal(await find('saveCard').getAttribute('download'), 'maki3-' + count + '.png')
  await click('shareClose')
  await click('back')
  await ready(skin, count, muted)
  console.log(skin, '描画・得点・効果音・共有画像 OK')
  return screen
}

try {
  // 実際のスピーカーには出さず、Web Audio が音源の再生を開始した回数を確認する。
  await page.addInitScript(() => {
    window.sampleStarts = 0
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.sampleStarts++
      return start.apply(this, args)
    }
  })
  const response = await page.goto(url)
  if (live) assert.equal(response.status(), 200)
  await ready('classic', 0, false)
  assert.equal(await page.locator('#trail #looks, #trail [data-look], #skin, #skins').count(), 0)
  const classic = await play('classic', 1, false)
  await click('audio')
  await choice('real').click()
  await ready('real', 1, true)
  const real = await sample()
  assert.ok(difference(classic, real) > 30, 'スキン切り替え後も同じ画面です')
  await page.reload()
  await ready('real', 1, true)
  const restored = await play('real', 2, true)
  assert.ok(difference(real, restored) < 15, '再読み込みでスキンの表示が変わりました')
  await choice('classic').press('Enter')
  await ready('classic', 2, true)
  assert.ok(difference(classic, await sample()) < 15, 'クラシックの表示が復元されません')
  await click('audio')
  await page.reload()
  await ready('classic', 2, false)
  assert.deepEqual(errors, [])
  console.log(gl ? 'WebGL' : 'Canvas', 'スキン切り替え・保存・記録共通・ミュート OK')
} finally {
  await browser.close()
}
