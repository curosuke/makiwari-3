import assert from 'node:assert/strict'
import test from 'node:test'
import { gameURL, postLinks, postText } from './src/share.js'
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
  assert.ok(links.text.endsWith('#巻き割り3\n' + url))
  for (const link of [links.x, links.line]) assert.equal(new URL(link).searchParams.get('text'), links.text)
})
