import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
const folder = 'release-review'
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
})
let errors = []
try {
  const p = await browser.newPage({ locale: 'ja-JP', viewport: { width: 1920, height: 1080 } })
  p.setDefaultTimeout(90000)
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(pathToFileURL('dist/index.html').href)
  await p.locator('#loading').waitFor({ state: 'hidden' })
  assert.ok(await p.evaluate(() => typeof window.qa === 'undefined'))
  const shot = async (name) => p.screenshot({ path: folder + '/' + name + '.png', timeout: 60000 })
  await shot('desktop')
  await shot('desktop2')
  await p.evaluate(() => localStorage.setItem('maki3.best', '1000'))
  await p.reload()
  await p.locator('#loading').waitFor({ state: 'hidden' })
  for (const [w, h] of [
    [640, 480],
    [400, 320],
    [390, 844],
    [320, 568],
    [800, 1000],
    [805, 1000],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    await p.evaluate(() => document.querySelector('picture img').decode())
    await shot('size' + w)
    const ui = await p.evaluate(() => {
      const bounds = (s) => document.querySelector(s).getBoundingClientRect()
      const best = bounds('#best'),
        nav = bounds('nav'),
        button = bounds('#start')
      return { topGap: Math.round(nav.left - best.right), start: Math.round((button.top / innerHeight) * 100) }
    })
    assert.ok(ui.topGap >= 0)
    console.log(w, h, ui)
  }
} finally {
  await browser.close()
  if (errors.length) {
    console.error(errors)
    process.exitCode = 1
  }
}
