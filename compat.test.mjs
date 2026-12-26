// npm run build のあと node compat.test.mjs で実行。WebGL 無効の Chrome で配布版を確認する。
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const live = process.argv.includes('--live')
const url = live
  ? 'https://curosuke.github.io/makiwari-3/'
  : new URL('./dist/index.html', import.meta.url).href
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'chrome',
  headless: true,
  args: ['--disable-webgl', '--mute-audio'],
})

// 背景や操作ボタンだけが出て、ゲーム本体と手本の画像が空になる不具合も検出する。
async function checkDrawing(element) {
  await element.waitFor()
  const colors = await element.evaluate(async (source) => {
    if (source instanceof HTMLImageElement) await source.decode()
    const sample = document.createElement('canvas')
    sample.width = sample.height = 48
    const c = sample.getContext('2d')
    c.drawImage(source, 0, 0, 48, 48)
    const pixels = c.getImageData(0, 0, 48, 48).data
    const distinct = new Set()
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] > 128) distinct.add((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2])
    }
    return distinct.size
  })
  assert.ok(colors > 32, '描画内容が不足しています ' + element)
}

async function run(touch) {
  const viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 720 }
  const page = await browser.newPage({ locale: 'ja-JP', viewport, hasTouch: touch, isMobile: touch })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 200))
  })
  page.setDefaultTimeout(15000)
  const find = (id) => page.locator('#' + id)
  const activate = (id) => (touch ? find(id).tap() : find(id).click())
  const phase = (name) => page.locator('#game[data-mode="' + name + '"]').waitFor()
  if (!live && touch) {
    // 以前はタイトル用フォントの拒否でも起動全体が止まっていた。
    await page.addInitScript(() => {
      document.fonts.load = () => Promise.reject(Error('テスト用フォントエラー'))
    })
  }
  const response = await page.goto(url + (live && touch ? '?lite=1' : ''))
  if (live) assert.equal(response.status(), 200)
  assert.equal(
    await page.evaluate(() => document.createElement('canvas').getContext('webgl2') === null),
    true,
  )
  await page.waitForFunction(() => {
    const screen = document.getElementById('loading')
    return screen.hidden || /失敗/.test(screen.textContent)
  })
  assert.ok(await find('loading').isHidden(), await find('loading').textContent())
  assert.equal(await find('game').getAttribute('data-renderer'), 'canvas')
  await phase('title')
  await checkDrawing(find('play'))
  await activate('help')
  await checkDrawing(find('yes'))
  await checkDrawing(find('no'))
  assert.notEqual(await find('yes').getAttribute('src'), await find('no').getAttribute('src'))
  await activate('ok')
  await activate('start')
  await phase('judge')
  await activate('pause')
  await find('sheet').waitFor()
  assert.equal(await find('heading').innerText(), 'ひと休み')
  await activate('ok')
  if (touch) await page.touchscreen.tap(195, 420)
  else await page.keyboard.press('Space')
  await phase('hit')
  assert.equal(await find('score').textContent(), '1')
  // 2本目も必ず薪。見送って時間切れの結果を表示する。
  await phase('result')
  assert.equal(await find('total').innerText(), '1')
  assert.match(await find('reason').innerText(), /時間切れ/)
  await activate('shareOpen')
  await checkDrawing(find('sharePicture'))
  const size = await find('sharePicture').evaluate((img) => [img.naturalWidth, img.naturalHeight])
  assert.deepEqual(size, [1440, 810])
  assert.equal(await find('saveCard').getAttribute('download'), 'maki3-1.png')
  for (const id of ['postX', 'postLine']) {
    const text = new URL(await find(id).getAttribute('href')).searchParams.get('text')
    assert.match(text, /薪を1本割った/)
    assert.doesNotMatch(text, /file:/)
    if (live) assert.equal(text.split('\n').pop(), url)
  }
  await activate('shareClose')
  await activate('back')
  await phase('title')
  await checkDrawing(find('play'))
  assert.equal(await find('record').innerText(), '1')
  await page.close()
  assert.deepEqual(errors, [])
  console.log('WebGL 無効時の起動・手本・停止・得点・結果・共有画像 OK', touch ? 'スマホ' : 'PC')
}

try {
  await run(false)
  await run(true)
} finally {
  await browser.close()
}
