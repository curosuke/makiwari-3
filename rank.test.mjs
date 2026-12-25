import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchScores, issueUrl, japanDay, leaderboard, readScore } from './src/rank.mjs'

const day = '2026-12-25'
const sample = { rule: 'three', day, score: 42, saved: 12, critical: 3, ms: 12345 }
const issue = (login, fields = {}) => {
  const row = { ...sample, ...fields }
  const link = new URL(issueUrl(row, day))
  return {
    title: link.searchParams.get('title'),
    body: link.searchParams.get('body'),
    user: { type: 'User', login },
    created_at: day + 'T12:00:00Z',
  }
}

test('登録リンクは固定の投稿先と定型文のみ。0本・無心・異常値は対象外', () => {
  const url = new URL(issueUrl({ ...sample, login: 'ignored', text: 'ignored' }, day))
  assert.equal(url.origin + url.pathname, 'https://github.com/curosuke/makiwari-3/issues/new')
  assert.deepEqual([...url.searchParams.keys()], ['title', 'body'])
  assert.ok(!url.href.includes('ignored'))
  for (const bad of [
    { score: 0 }, { rule: 'zen' }, { day: '2026-04-31' }, { saved: -1 },
    { rule: 'daily', score: 101 }, { ms: NaN }, { critical: 43 }, { ms: 0.1 },
  ]) assert.equal(issueUrl({ ...sample, ...bad }, day), null)
})

test('Issueの投稿元と内容を検査し、PR・bot・本文変更・不正な名前を除外', () => {
  const base = issue('maki-3')
  const expected = { ...sample, login: 'maki-3', time: Date.parse(base.created_at) }
  assert.deepEqual(readScore({ ...base, body: base.body.replaceAll('\n', '\r\n') }), expected)
  for (const bad of [
    { pull_request: {} }, { user: { type: 'Bot', login: 'maki-3' } },
    { user: { type: 'User', login: '<img src=1>' } }, { body: base.body + '\n悪意のある追記' },
    { body: base.body.replace('42', '43') }, { created_at: 'invalid' }, { title: '普通の不具合報告' },
  ]) assert.equal(readScore({ ...base, ...bad }), null)
})

test('日替わりの切り替えは日本時間の午前0時。投稿締め切りも共通', () => {
  const before = '2026-12-25T14:59:59.999Z'
  const after = '2026-12-25T15:00:00.000Z'
  assert.equal(japanDay(Date.parse(before)), day)
  assert.equal(japanDay(Date.parse(after)), '2026-12-26')
  const daily = issue('guest', { rule: 'daily' })
  assert.ok(readScore({ ...daily, created_at: before }))
  assert.equal(readScore({ ...daily, created_at: after }), null)
  assert.equal(issueUrl({ ...sample, rule: 'daily' }, '2026-12-26'), null)
})

test('種目別の自己ベスト、同順位、同点の日替わりは合計反応時間で集計', () => {
  const rows = [
    issue('Fox'), issue('fox', { score: 20 }), issue('Fox', { rule: 'classic', critical: 0, score: 65 }),
    issue('Bear'), issue('Wood', { score: 38 }), issue('Owl', { rule: 'daily', score: 100 }),
    issue('Bear', { rule: 'daily', score: 100, ms: 12000 }),
    issue('Owl', { rule: 'daily', score: 100, ms: 12400 }),
  ].map(readScore)
  const order = (tab) => leaderboard(rows, tab, day).map(({ login, score, rank }) => [login, score, rank])
  assert.deepEqual(order('three'), [['Fox', 42, 1], ['Bear', 42, 1], ['Wood', 38, 3]])
  assert.deepEqual(order('all'), [['Fox', 65, 1], ['Bear', 42, 2], ['Wood', 38, 3]])
  assert.deepEqual(order('daily'), [['Bear', 100, 1], ['Owl', 100, 2]])
  assert.deepEqual(leaderboard(rows, 'daily', '2026-12-26'), [])
})

test('複数ページを固定の読み取り先から集計し、取得失敗を空欄扱いにしない', async () => {
  let n = 0
  const rows = await fetchScores(undefined, async (url, opts) => {
    n++
    assert.equal(opts.credentials, 'omit')
    assert.ok(url.startsWith('https://api.github.com/repos/curosuke/makiwari-3/issues?'))
    assert.equal(new URL(url).searchParams.get('page'), String(n))
    return {
      ok: true,
      headers: { get: () => '<https://example.org/>; rel="next"' },
      json: async () => n === 1
        ? Array.from({ length: 100 }, (_, i) => issue('player-' + i))
        : [issue('champion', { score: 5000 })],
    }
  })
  const top = leaderboard(rows, 'three', day)
  assert.equal(n, 2)
  assert.equal(rows.length, 101)
  assert.equal(top.length, 20)
  assert.equal(top[0].login, 'champion')
  await assert.rejects(fetchScores(undefined, async () => ({ ok: false, status: 429 })), /limit/)
})
