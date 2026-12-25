// node mobile.test.mjs [--webkit] [--live]
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const useWebKit = process.argv.includes('--webkit')
const live = process.argv.includes('--live')
const localBrowsers = fileURLToPath(new URL('../browser-check/', import.meta.url))
if (useWebKit && existsSync(localBrowsers)) process.env.PLAYWRIGHT_BROWSERS_PATH ??= localBrowsers
const { chromium, webkit } = await import('playwright-core')
const browser = useWebKit
  ? await webkit.launch({ headless: true })
  : await chromium.launch({
      channel: process.env.BROWSER || 'chrome',
      headless: true,
      args: ['--mute-audio'],
    })
const url = live
  ? 'https://curosuke.github.io/makiwari-3/'
  : new URL('./docs/index.html', import.meta.url).href
const screens = [
  // 幅、高さ、上・左右の安全域、記録
  [390, 648, 0, 0, 17],
  [320, 568, 0, 0, 8888],
  [390, 648, 59, 0, 8888],
  [375, 548, 50, 0, 42],
  [568, 320, 0, 0, 8888],
  [844, 390, 0, 59, 8888],
]

try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 648 },
  })
  const cdp = useWebKit ? null : await page.context().newCDPSession(page)
  const response = await page.goto(url + '?lite=1')
  if (live) assert.equal(response.status(), 200)
  await page.locator('#loading').waitFor({ state: 'hidden' })
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height, top, side, score] of screens) {
    await page.setViewportSize({ width, height })
    // Chrome は環境変数をエミュレート。WebKit は CSS の安全域変数に同じ値を設定。
    if (cdp)
      await cdp.send('Emulation.setSafeAreaInsetsOverride', {
        insets: { top, topMax: top, left: side, right: side, bottom: 0 },
      })
    const gaps = await page.evaluate(
      ({ top, side, score, useWebKit }) => {
        const $ = (s) => document.querySelector(s)
        const game = $('#game')
        if (useWebKit) {
          game.style.setProperty('--safe-top', top + 'px')
          game.style.setProperty('--safe-x', side ? side + 'px' : '')
        }
        $('#record').textContent = $('#score').textContent = score
        return ['title', 'title-no-full', 'judge'].map((mode) => {
          const playing = mode === 'judge'
          game.dataset.mode = playing ? 'judge' : 'title'
          $('#full').hidden = mode === 'title-no-full'
          const best = $('#best').getBoundingClientRect()
          const nav = $('nav').getBoundingClientRect()
          const buttons = [...document.querySelectorAll('nav button')].filter((b) => b.offsetWidth)
          const check = (ok, name) => {
            if (!ok) throw Error(innerWidth + '×' + innerHeight + ' ' + mode + ' ' + name)
          }
          check(best.left >= side && nav.right <= innerWidth - side, '左右の安全域')
          check(
            Math.min(nav.top, best.top) >= top &&
              nav.right >= innerWidth - Math.max(side, innerWidth * 0.03) - 1,
            '上段の位置',
          )
          check(nav.left - best.right >= 8, '記録とメニューの間隔')
          check(buttons.length === (mode === 'title' ? 3 : 2), 'ボタンの個数')
          let edge = nav.left - 6
          for (const button of buttons) {
            const r = button.getBoundingClientRect()
            check(r.width >= 32 && Math.abs(r.width - r.height) < 1, button.id + ' の大きさ')
            check(r.left >= edge + 5 && Math.abs(r.top - best.top) < 1, button.id + ' の位置')
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            check(button.contains(hit), button.id + ' のタップ領域')
            edge = r.right
          }
          // #count 自体は画面幅いっぱいなので文字だけの領域を測る。
          const range = document.createRange()
          range.selectNodeContents($('#count'))
          const center = playing ? range.getBoundingClientRect() : $('#logo').getBoundingClientRect()
          check(center.width > 0 && center.height > 0, '本数またはロゴが非表示')
          for (const box of [best, nav])
            check(
              center.top >= box.bottom + 4 || center.right <= box.left - 4 || center.left >= box.right + 4,
              '本数またはロゴと上段の重なり',
            )
          return Math.round(nav.left - best.right)
        })
      },
      { top, side, score, useWebKit },
    )
    console.log(width + '×' + height, '安全域', top, side, '記録とメニューの間隔（px）', gaps.join(' / '))
  }
  console.log(useWebKit ? 'WebKit' : 'Chrome', live ? '公開版' : 'ローカル版', '上部メニュー OK')
} finally {
  await browser.close()
}
