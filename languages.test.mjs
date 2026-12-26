// node build.mjs --preview && node languages.test.mjs [--gl | --webkit]
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { languages } from './src/i18n.mjs'

const gl = process.argv.includes('--gl')
const kit = process.argv.includes('--webkit')
const browsers = fileURLToPath(new URL('../browser-check/', import.meta.url))
if (kit && existsSync(browsers)) process.env.PLAYWRIGHT_BROWSERS_PATH ??= browsers
const { chromium, webkit } = await import('playwright-core')
const folder = kit ? 'gallery/kit-locale/' : 'gallery/locales/'
mkdirSync(folder, { recursive: true })
const screens = [
  [320, 568],
  [390, 648],
  [421, 526],
  [424, 393],
  [501, 626],
  [640, 800],
  [844, 390],
  [1280, 720],
]
const browser = kit
  ? await webkit.launch({ headless: true })
  : await chromium.launch({
      channel: process.env.BROWSER || 'chrome',
      headless: true,
      args: ['--mute-audio', ...(gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])],
    })
const issues = []
const titles = new Set()
const logos = new Set()
try {
  const page = await browser.newPage({
    locale: 'de-DE',
    viewport: { width: 390, height: 648 },
    hasTouch: true,
    isMobile: true,
  })
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text().slice(0, 180))
  })
  const $ = (selector) => page.locator(selector)
  const tap = (selector) => $(selector).tap()
  const resize = (width, height) => page.setViewportSize({ width, height })

  async function ready(lang, mode, skin) {
    await $('#loading').waitFor({ state: 'hidden' })
    await page.evaluate(async () => {
      await document.fonts.ready
      qa.freeze()
    })
    assert.equal(await $('html').getAttribute('lang'), lang)
    assert.equal(await $('#game').getAttribute('data-rule'), mode)
    assert.equal(await $('#game').getAttribute('data-skin'), skin)
    assert.equal(await $('#game').getAttribute('data-renderer'), gl ? 'webgl' : 'canvas')
  }

  async function open(lang, query = {}) {
    const url = new URL('./preview.html', import.meta.url)
    if (!gl) url.searchParams.set('lite', '1')
    for (const [key, val] of Object.entries(query)) url.searchParams.set(key, val)
    await page.goto(url.href)
    await ready(lang, query.mode || 'three', query.skin || 'classic')
  }

  async function switchLanguage() {
    // 初回はブラウザ言語。スキンとモードを画面から変更してから言語だけ切り替える。
    await open('de')
    await tap('#looks [data-look="real"]')
    await ready('de', 'three', 'real')
    await tap('#chooseRule')
    await tap('#rulesList [data-rule="zen"]')
    await tap('#language')
    await $('#languages[open]').waitFor()
    const choices = await $('#languages [data-lang]').evaluateAll((items) =>
      items.map((el) => el.dataset.lang),
    )
    assert.deepEqual(choices.sort(), languages.map(([id]) => id).sort())
    await page.keyboard.press('Escape')
    await $('#languages').waitFor({ state: 'hidden' })
    assert.equal(await $('html').getAttribute('lang'), 'de')
    assert.equal(await $('#game').getAttribute('data-mode'), 'title')

    await tap('#language')
    const historyLength = await page.evaluate(() => history.length)
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get('lang') === 'en'),
      tap('#languages [data-lang="en"]'),
    ])
    await ready('en', 'zen', 'real')
    assert.equal(await page.evaluate(() => history.length), historyLength, '言語切替前の履歴が残った')
    assert.equal(await page.evaluate(() => localStorage.getItem('maki3.lang')), 'en')
    // URL指定なしでは保存した言語、指定ありではその言語・ルール・スキンを優先。
    await open('en', { mode: 'zen', skin: 'real' })
    await open('fr', { lang: 'fr', mode: 'daily', skin: 'classic' })
    console.log('ブラウザ言語・Esc・言語選択・設定保持・共有URL優先 OK')
  }

  async function checkLogo(lang) {
    const title = await page.title()
    assert.ok(title && !titles.has(title), lang + ' 言語別タイトル ' + title)
    titles.add(title)
    assert.equal(await $('h1').getAttribute('aria-label'), title)
    assert.ok(await $('#logo').isVisible(), lang + ' ロゴが非表示')
    // 画像全体の転送を避け、縮小サンプルで空白と同一ロゴを検出。
    const logo = await $('#logo').evaluate((src) => {
      const canvas = document.createElement('canvas')
      canvas.width = 260
      canvas.height = 68
      const c = canvas.getContext('2d')
      c.drawImage(src, 0, 0, 260, 68)
      const pixels = c.getImageData(0, 0, 260, 68).data
      let ink = 0
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 100) ink++
      return ink > 1500 ? canvas.toDataURL() : null
    })
    assert.ok(logo && !logos.has(logo), lang + ' ロゴが空白または他言語と同じ')
    logos.add(logo)
  }

  async function layout(lang) {
    for (const [width, height] of screens) {
      await resize(width, height)
      const errors = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        const errors = []
        const seen = []
        const record = document.querySelector('#record')
        const saved = record.textContent
        record.textContent = '8888'
        for (const name of ['#best', '#looks', '#language', 'nav', 'h1', '#start', '#trail']) {
          const el = document.querySelector(name)
          const r = el.getBoundingClientRect()
          if (
            !r.width ||
            !r.height ||
            r.left < -0.5 ||
            r.top < -0.5 ||
            r.bottom > innerHeight + 0.5 ||
            r.right > innerWidth + 0.5
          )
            errors.push(name + ' 表示範囲 ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))
          for (const [other, b] of seen) {
            const w = Math.min(r.right, b.right) - Math.max(r.left, b.left)
            const h = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)
            if (w > 0.5 && h > 0.5)
              errors.push(other + ' と ' + name + ' の重なり ' + Math.round(w) + '×' + Math.round(h))
          }
          seen.push([name, r])
        }
        for (const b of document.querySelectorAll('#best, #home button, nav button, #language')) {
          if (!b.offsetWidth) continue
          const id = b.id || b.dataset.look
          if (b.scrollWidth > b.clientWidth + 1)
            errors.push(id + ' 横にはみ出し ' + (b.scrollWidth - b.clientWidth) + 'px')
          if (b.matches('button')) {
            const r = b.getBoundingClientRect()
            if (!b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
              errors.push(id + ' タップ不可')
          }
        }
        record.textContent = saved
        return errors
      })
      for (const msg of errors) issues.push([lang, width + '×' + height, msg].join(' '))
    }
  }

  async function inspect(lang, selector) {
    const root = $(selector)
    await root.waitFor()
    const { text, overflow } = await root.evaluate((el) => {
      const visible = [el, ...el.querySelectorAll('[title],[aria-label],[alt],[placeholder]')].filter(
        (node) => node.getClientRects().length,
      )
      const labels = visible.flatMap((node) =>
        ['aria-label', 'title', 'alt', 'placeholder'].map((key) => node.getAttribute(key)),
      )
      // ゲーム全体には画面より大きな背景がある。横スクロールはダイアログ内を検査する。
      return {
        text: [el.innerText, ...labels].join(' '),
        overflow: el.matches('dialog') ? el.scrollWidth - el.clientWidth : 0,
      }
    })
    if (overflow > 1) issues.push(lang + ' ' + selector + ' 横にはみ出し ' + overflow + 'px')
    if (lang === 'ja') return
    const jp = lang.startsWith('zh')
      ? /[\p{sc=Hiragana}\p{sc=Katakana}]/u
      : /[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Han}]/u
    const leak = text.split(/\s+/).find((word) => jp.test(word))
    if (leak) issues.push(lang + ' ' + selector + ' 日本語が残っている候補 ' + leak)
  }

  async function panels(lang) {
    await inspect(lang, '#game')
    await tap('#help')
    await inspect(lang, '#sheet')
    await tap('#moreGuide')
    await inspect(lang, '#sheet')
    await tap('#ok')
    for (const [button, panel, close] of [
      ['#chooseRule', '#rulePicker', '#ruleClose'],
      ['#village', '#lodge', '#lodgeClose'],
      ['#leaders', '#ranking', '.rankHead button'],
    ]) {
      await tap(button)
      await inspect(lang, panel)
      await tap(close)
    }
  }

  async function play(lang) {
    // プレビューの時間だけ進める。操作はタップで行い、1本割って次を見逃す。
    const advance = (phase) =>
      page.evaluate((target) => {
        for (let i = 0; i < 15 && qa.g.phase !== target; i++) qa.advance(2400)
        if (qa.g.phase !== target) throw Error('予期しない状態 ' + qa.g.phase)
      }, phase)
    await tap('#start')
    await inspect(lang, '#hud')
    await advance('judge')
    await tap('#play')
    await advance('result')
    assert.equal(await $('#total').innerText(), '1')
    await inspect(lang, '#sheet')
    await tap('#shareOpen')
    await $('#sharePicture').waitFor()
    await $('#sharePicture').evaluate((img) => img.decode())
    await inspect(lang, '#shareSheet')
    const message = await $('#rawText').inputValue()
    assert.ok(message.includes(await page.title()), lang + ' 投稿文にタイトルがない')
    assert.doesNotMatch(message, /undefined|NaN|file:/)
  }

  if (!gl) await switchLanguage()
  for (const [lang] of languages) {
    if (gl && lang !== 'en') continue
    await resize(390, 648)
    await open(lang, { lang, mode: 'three', skin: 'classic' })
    await checkLogo(lang)
    const name = folder + lang + (gl ? '-gl' : '-lite')
    await page.screenshot({ path: name + '.png' })
    if (!gl) {
      await layout(lang)
      await resize(320, 568)
      await panels(lang)
    }
    await play(lang)
    await page.screenshot({ path: name + '-card.png' })
    console.log(lang, gl ? 'Three.js' : '軽量表示', await page.title(), '結果・共有画像まで確認')
  }
  assert.deepEqual(issues, [])
} finally {
  await browser.close()
}
