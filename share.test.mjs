import assert from 'node:assert/strict'
import test from 'node:test'
import { gameURL, postLinks, postText, shareMessage } from './src/share.js'
test('ローカルファイル、開発用のホスト名、数値アドレスを投稿に含めない', () => {
  for (const src of [
    'file:///C:/private/secret.html',
    'http://localhost:9999/play',
    'http://127.0.0.1:8080',
    'http://192.168.0.1/play',
    'http://demo.local/test',
  ]) {
    const url = gameURL(new URL(src))
    assert.equal(url, '')
    const links = postLinks(postText(3, 1, 5), url)
    assert.ok(!links.text.includes(src))
  }
})
test('公開時にクエリとフラグメントを除外し、記録と日本語タグを保つ', () => {
  const url = gameURL(new URL('https://example.org/games/maki3/?key=password#value'))
  const links = postLinks(postText(178, 68, 320), url)
  assert.equal(url, 'https://example.org/games/maki3/')
  assert.ok(links.text.includes('178本') && links.text.includes('68回') && links.text.includes('320本'))
  assert.ok(links.text.endsWith('#薪割り３\n' + url))
  for (const link of [links.x, links.line]) assert.equal(new URL(link).searchParams.get('text'), links.text)
})

test('共有URLには選んだ言語とデイリー指定だけを残す', () => {
  const base = 'https://example.org/makiwari-3/'
  const page = new URL(base + '?lang=de&mode=daily&auth=secret#value')
  assert.equal(gameURL(page, 'three', 'en'), base + '?lang=en')
  assert.equal(gameURL(page, 'daily', 'fr'), base + '?mode=daily&lang=fr')
  assert.equal(gameURL(page, 'daily', 'ja'), base + '?mode=daily')
  assert.equal(gameURL(page, 'classic', 'ja'), base)
  assert.equal(gameURL(new URL('file:///C:/game/index.html'), 'daily', 'fr'), '')
})

test('今日の100本は反応合計を画像と本文の両方に載せ、専用タグを付ける', () => {
  const game = { rule: 'daily', score: 100, day: '2026-12-25', ms: 12140, saved: 47, critical: 18 }
  const { heading, caption, text } = shareMessage(game, 100)
  assert.equal(heading, '100 本')
  assert.ok(caption.includes(game.day) && caption.includes('今日の100本') && caption.includes('12.140秒'))
  assert.ok(text.includes(caption) && text.endsWith('#薪割り３ #今日の100本'))
})

test('薪割り３の見出しは一度だけ表示し、無心モードでは見送りと会心を省く', () => {
  const game = { rule: 'three', score: 1, saved: 0, critical: 1 }
  const three = shareMessage(game, 2)
  assert.match(three.text, /^『薪割り３』\n薪を1本割った！/)
  assert.ok(three.text.includes('見送り 0回') && three.text.includes('会心 1回'))
  const zen = shareMessage({ ...game, rule: 'zen' }, 2)
  assert.match(zen.text, /無心モード/)
  assert.doesNotMatch(zen.text + zen.caption, /見送り|会心|undefined/)
})
