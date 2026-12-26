import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dict, lang, resolveLanguage } from './i18n.mjs'

test('地域や表記の違いを対応する言語へまとめる', () => {
  assert.equal(lang, 'ja')
  for (const [code, expected] of Object.entries({
    'zh-HK': 'zh-TW',
    zh_Hant: 'zh-TW',
    'zh-Hans-CN': 'zh-CN',
    zh: 'zh-CN',
    'ja-JP': 'ja',
    'ko-KR': 'ko',
    'pt-PT': 'pt-BR',
    'es-MX': 'es',
    'fr-CA': 'fr',
    'de-AT': 'de',
    'en-GB': 'en',
    test: null,
  }))
    assert.equal(resolveLanguage(code), expected)
})

test('翻訳漏れは読み込み時に検知し、数字を文中の所定の位置に表示する', () => {
  assert.throws(() => dict({ message: ['こんにちは'] }), /Translation/)
  const text = dict({ count: Array(9).fill('{1}から{0}へ') })
  assert.equal(text('count', 12, 3), '3から12へ')
  assert.throws(() => text('typo'), /Unknown translation/)
})
