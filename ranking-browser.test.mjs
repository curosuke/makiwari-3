// npm run test:ranking
// 公開時と同じオリジンをブラウザ内に再現し、API はすべて検証用の空の SQLite に接続する。
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFixture } from './ranking-server/fixture.mjs'

const base = 'https://curosuke.github.io/makiwari-3/'
const service = 'https://ranking.example'
const index = 'gallery/rank-build/index.html'
const gallery = 'gallery/ranking'
const nickname = '湖畔の木こり'

// 本物の認証画面に接続せず、成功・後片付けのコールバックと表示領域を再現。
const widget =
  '(' +
  function testWidget(failFirst) {
    const widgets = new Map()
    window.turnstile = {
      render(el, options) {
        if (options.action !== 'rank' || options.sitekey !== '1x00000000000000000000AA')
          throw Error('テスト用の認証設定が不正')
        const parent = typeof el === 'string' ? document.querySelector(el) : el
        const tag = document.createElement('div')
        const id = 'test-' + widgets.size
        const compact = options.size === 'compact'
        tag.style.cssText = 'background:#f3f4f5;color:#243521;display:grid;place-items:center;max-width:100%;'
        tag.style.width = compact ? '150px' : '300px'
        tag.style.height = compact ? '140px' : '65px'
        tag.textContent = 'テスト用の認証'
        if (options.appearance !== 'interaction-only') parent.append(tag)
        const callback = () => {
          if (failFirst) {
            failFirst = false
            options['error-callback']('test-error')
          } else options.callback('test-widget-token')
        }
        widgets.set(id, { tag, callback })
        setTimeout(() => widgets.get(id)?.callback(), 20)
        return id
      },
      remove(id) {
        widgets.get(id)?.tag.remove()
        widgets.delete(id)
      },
      reset(id) {
        setTimeout(() => widgets.get(id)?.callback(), 20)
      },
    }
  }.toString() +
  ')'

test('スマホでプレイ、ニックネーム登録、再表示、通信障害時の端末記録', async (t) => {
  assert.ok(existsSync(index), 'テスト用のランキング設定で先にビルドしてください')
  mkdirSync(gallery, { recursive: true })
  const handle = createFixture(t)
  const browser = await chromium.launch({
    channel: process.env.BROWSER || 'chrome',
    headless: true,
    args: ['--disable-webgl', '--mute-audio'],
  })
  t.after(() => browser.close())
  const errors = []
  const history = []
  const players = new Set()
  let outage = false
  let holdFinish
  let widgets = 0
  async function device(width, height, skin, rule) {
    const page = await browser.newPage({
      locale: 'ja-JP',
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(12000)
    page.on('pageerror', (err) => errors.push(err.message))
    // 既知のリソース以外は例外にする。外部へのフォールバックはしない。
    await page.context().route('**/*', async (route) => {
      try {
        const req = route.request()
        const url = new URL(req.url())
        if (url.origin + url.pathname === base) return await route.fulfill({ path: index })
        if (url.pathname === '/favicon.ico') return await route.fulfill({ status: 204 })
        if (url.origin === new URL(base).origin && /^\/makiwari-3\/media\/[\w-]+\.webp$/.test(url.pathname))
          return await route.fulfill({ path: 'docs/' + url.pathname.slice('/makiwari-3/'.length) })
        if (url.origin + url.pathname === 'https://challenges.cloudflare.com/turnstile/v0/api.js') {
          widgets++
          return await route.fulfill({
            contentType: 'text/javascript',
            body: widget + '(' + (rule === 'classic') + ')',
          })
        }
        assert.equal(url.origin, service, '許可していない通信先')
        assert.match(url.pathname, /^\/api\/(start|board|finish)$/)
        const headers = new Headers(req.headers())
        assert.equal(headers.get('origin'), new URL(base).origin)
        assert.equal(headers.has('referer'), false)
        assert.equal(headers.has('cookie'), false)
        headers.set('CF-Connecting-IP', '192.0.2.21')
        const request = new Request(url, { method: req.method(), body: req.postData(), headers })
        const response = outage
          ? Response.json(
              { error: 'unavailable' },
              {
                status: 503,
                headers: { 'Access-Control-Allow-Origin': new URL(base).origin },
              },
            )
          : await handle(request)
        const body = await response.text()
        if (req.method() === 'POST') {
          history.push({
            path: url.pathname,
            sent: req.postDataJSON(),
            data: JSON.parse(body),
            status: response.status,
          })
        }
        if (url.pathname === '/api/finish' && holdFinish) await holdFinish.promise
        return await route.fulfill({
          status: response.status,
          headers: Object.fromEntries(response.headers),
          body,
        })
      } catch (err) {
        errors.push(String(err))
        await route.abort().catch(() => {})
      }
    })
    await page.goto(base + '?skin=' + skin + '&mode=' + rule + '&lite=1')
    await page.locator('#loading').waitFor({ state: 'hidden' })
    assert.equal(await page.locator('#game').getAttribute('data-rule'), rule)
    assert.equal(await page.locator('#game').getAttribute('data-skin'), skin)
    assert.equal(await page.title(), '薪割り３')
    return page
  }
  const shot = (page, name) =>
    page.screenshot({ path: gallery + '/' + name + '.png', animations: 'disabled' })
  const close = async (page) => {
    await page.locator('.rankHead button').tap()
    await page.locator('#ranking').waitFor({ state: 'detached' })
  }
  const finishes = () => history.filter((x) => x.path === '/api/finish')
  async function play(page, score) {
    const { width, height } = page.viewportSize()
    await page.locator('#start').tap()
    for (let i = 1; i <= score; i++) {
      await page.locator('#game[data-mode="judge"]').waitFor()
      await page.touchscreen.tap(Math.round(width / 2), Math.round(height * 0.55))
      await page.waitForFunction((n) => document.getElementById('score').textContent === String(n), i)
    }
    // 通常の初回は3本のあとにぬいぐるみ。見送ってから次の薪を時間切れにする。
    await page.locator('#results').waitFor()
    assert.equal(await page.locator('#total').innerText(), String(score))
    assert.ok(await page.locator('#postRank').isVisible())
  }
  const boardReady = (page) => page.locator('#ranking .rankFoot button:enabled').waitFor()
  for (const [rule, skin, width, height, count, tab] of [
    ['three', 'classic', 390, 648, 3, '通常'],
    ['classic', 'real', 320, 568, 1, '歴代'],
    ['daily', 'real', 375, 600, 1, '今日の100本'],
  ]) {
    const page = await device(width, height, skin, rule)
    const $ = (selector) => page.locator(selector)
    const before = finishes().length
    const loaded = widgets
    await $('#leaders').tap()
    await boardReady(page)
    assert.equal(widgets, loaded)
    assert.equal(await $('#nickname').count(), 0)
    if (rule !== 'three') {
      assert.match(await $('#ranking .player').first().innerText(), /湖畔の木こり/)
      assert.equal(await $('#ranking .mine').count(), 0)
    }
    await close(page)
    await play(page, count)
    assert.equal(widgets, loaded)
    await shot(page, rule + '-result')
    await $('#postRank').tap()
    await $('#nickname').waitFor()
    await boardReady(page)
    if (rule === 'classic') {
      await $('.rankAuth button').waitFor()
      assert.ok(await $('#submitRank').isDisabled())
      assert.equal(finishes().length, before)
      await shot(page, 'auth-error')
      await $('.rankAuth button').tap()
    }
    assert.equal(await $('.rankTabs [aria-pressed="true"]').innerText(), tab)
    assert.equal(await $('#nickname').inputValue(), '')
    await $('#nickname').tap()
    await $('#nickname').fill('<名前>')
    await $('#submitRank').tap()
    await $('#rankError').waitFor()
    assert.equal(finishes().length, before)
    await $('#nickname').fill('　' + nickname + ' ')
    await shot(page, rule + '-form')
    assert.ok(await $('#ranking').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    if (rule === 'three') {
      // 応答を保留して、送信中の画面を閉じてから開き直す。再送信や新しい入力は不可。
      holdFinish = Promise.withResolvers()
      try {
        await Promise.all([page.waitForRequest(service + '/api/finish'), $('#submitRank').tap()])
        await close(page)
        await $('#postRank').tap()
        await $('#submitRank').waitFor()
        assert.ok(await $('#submitRank').isDisabled())
        assert.ok(await $('#nickname').evaluate((input) => input.readOnly))
        await boardReady(page)
        await shot(page, 'pending')
      } finally {
        holdFinish.resolve()
        holdFinish = undefined
      }
    } else await $('#submitRank').tap()
    await $('.rankDone').waitFor()
    await $('#ranking li.mine').waitFor()
    assert.equal(widgets, loaded + 1)
    assert.match(await $('.rankDone').innerText(), /全国\s*\d+位/)
    assert.ok((await $('#ranking li.mine').innerText()).includes(nickname))
    assert.ok((await $('#ranking li.mine strong').innerText()).includes(count + '本'))
    assert.equal(finishes().length, before + 1)
    const { sent, data, status } = finishes().at(-1)
    assert.equal(status, 200)
    assert.deepEqual(Object.keys(sent).sort(), ['events', 'key', 'name', 'player', 'token', 'v'])
    assert.equal(sent.name, nickname)
    assert.equal(sent.token, 'test-widget-token')
    assert.equal(sent.events.filter((n) => n >= 0).length, count)
    if (rule === 'three') assert.equal(sent.events.at(-1), -1)
    assert.equal(data.best, count)
    assert.equal(data.rows.filter((row) => row.mine).length, 1)
    const start = history.findLast((x) => x.path === '/api/start')
    assert.equal(start.sent.rule, rule)
    assert.equal(start.sent.player, sent.player)
    assert.equal(start.data.key, sent.key)
    assert.ok(!players.has(sent.player))
    players.add(sent.player)
    await shot(page, rule + '-registered')
    await close(page)
    await $('#postRank').tap()
    await $('.rankDone').waitFor()
    assert.equal(await $('#submitRank').count(), 0)
    assert.equal(widgets, loaded + 1)
    assert.equal(finishes().length, before + 1)
    await boardReady(page)
    await close(page)
    await $('#back').tap()
    await page.reload()
    await $('#loading').waitFor({ state: 'hidden' })
    await $('#leaders').tap()
    await $('.rankTabs').getByRole('button', { name: tab, exact: true }).tap()
    await boardReady(page)
    await $('#ranking li.mine').waitFor()
    if (rule === 'classic') assert.equal(await $('#ranking li').count(), 2)
    await page.close()
    assert.deepEqual(errors, [])
    t.diagnostic(rule + '・' + skin + '・' + width + 'px 順位登録と端末の識別を確認')
  }
  outage = true
  const page = await device(320, 568, 'classic', 'three')
  const loaded = widgets
  await play(page, 1)
  await page.locator('#postRank').tap()
  await page.locator('.rankInfo').waitFor()
  await boardReady(page)
  assert.match(await page.locator('.rankInfo').innerText(), /登録できません/)
  assert.match(await page.locator('.rankFeedback').innerText(), /接続できません/)
  assert.equal(await page.locator('#nickname, #submitRank').count(), 0)
  await shot(page, 'outage')
  await close(page)
  await page.locator('#shareOpen').tap()
  await page.locator('#sharePicture').waitFor()
  assert.match(await page.locator('#rawText').inputValue(), /薪割り３/)
  await page.locator('#shareClose').tap()
  await page.locator('#back').tap()
  await page.reload()
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('#record').textContent(), '1')
  // 順位対象外の無心モードでは、接続障害の有無にかかわらず API の呼び出し自体が不要。
  const calls = history.length
  await page.locator('#chooseRule').tap()
  await page.locator('#rulesList [data-rule="zen"]').tap()
  await page.locator('#start').tap()
  await page.locator('#game[data-mode="judge"]').waitFor()
  await page.touchscreen.tap(160, 300)
  await page.waitForFunction(() => document.getElementById('score').textContent === '1')
  await page.locator('#pause').tap()
  await page.locator('#finishZen').tap()
  await page.locator('#results').waitFor()
  assert.ok(await page.locator('#postRank').isHidden())
  assert.equal(history.length, calls)
  assert.equal(widgets, loaded)
  assert.equal(finishes().length, 3)
  assert.deepEqual(errors, [])
})
