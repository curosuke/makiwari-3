import assert from 'node:assert/strict'
import test from 'node:test'
import { createFixture } from './ranking-server/fixture.mjs'
import worker from './ranking-server/worker.mjs'

const base = Date.parse('2026-12-25T00:00:00Z')
const origin = 'https://curosuke.github.io'
const ip = '192.0.2.21'
const alice = crypto.randomUUID()
const bob = crypto.randomUUID()

// 実際の HTTP リクエストと同じ内容を関数へ直接渡す。外部への通信・公開投稿はない。
function client(t) {
  const request = createFixture(t)
  async function send(path, input, opts = {}) {
    const method = opts.method ?? 'POST'
    const headers = {
      origin: opts.origin ?? origin,
      'Content-Type': 'application/json',
      'CF-Connecting-IP': ip,
    }
    const body =
      method === 'POST' ? (opts.raw ?? JSON.stringify({ v: 1, player: alice, ...input })) : undefined
    const req = new Request('https://ranking.example/api/' + path, { method, body, headers })
    const res = await request(req, opts.now ?? base)
    assert.equal(res.headers.get('access-control-allow-origin'), origin)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    if (res.status === 204) return { status: res.status }
    return { status: res.status, ...(await res.json()) }
  }
  async function start(rule = 'three', player = alice, now = base) {
    const result = await send('start', { rule, player, experienced: false }, { now })
    assert.equal(result.status, 200)
    assert.equal(result.rule, rule)
    assert.equal(result.experienced, false)
    assert.ok(Number.isInteger(result.seed) && result.seed > 0 && result.seed <= 0xffffffff)
    return result
  }
  const finish = (ticket, events, input = {}, now = base + 30000) =>
    send(
      'finish',
      { key: ticket.key, events, token: 'test-widget-token', name: '森のクマ', ...input },
      { now },
    )
  const board = (tab = 'three', player = alice, now = base + 30000) => send('board', { tab, player }, { now })
  return { send, start, finish, board, env: request.env }
}

test('登録はサーバー計算、公開一覧に秘密の発行券やプレイヤーIDは出さない', async (t) => {
  const { start, finish, board, send } = client(t)
  const ticket = await start()
  assert.equal(ticket.day, '2026-12-25')
  assert.deepEqual(await board(), { status: 200, rows: [], rank: null, best: 0 })
  const registered = await finish(ticket, [995, 100, 0, -1], { name: '　木こりＡ１ ' })
  const row = {
    name: '木こりA1',
    rule: 'three',
    score: 3,
    saved: 1,
    ms: 1095,
    critical: 1,
    mine: true,
    rank: 1,
  }
  assert.deepEqual(registered, { status: 200, improved: true, rows: [row], rank: 1, best: 3 })
  assert.deepEqual((await board()).rows, [row])
  const publicBoard = await send('board?tab=all', {}, { method: 'GET' })
  assert.deepEqual(publicBoard, { status: 200, rows: [{ ...row, mine: false }], rank: null, best: 0 })
})

test('韓国語・中国語・アクセント付きの名前を登録でき、不可視のハングル文字は拒否する', async (t) => {
  const { start, finish } = client(t)
  const ticket = await start()
  for (const name of ['\u3164', 'a\u115F', '\u1160', '\uFFA0'])
    assert.equal((await finish(ticket, [100], { name })).status, 400)
  const result = await finish(ticket, [100], { name: '마루 森 林 Éñä' })
  assert.equal(result.status, 200)
  assert.equal(result.rows[0].name, '마루 森 林 Éñä')
})

test('同一内容なら再送でき、別内容・別端末の送信は受理しない', async (t) => {
  const { start, finish, board } = client(t)
  const ticket = await start()
  assert.deepEqual(await finish(ticket, [55], { player: bob }), { status: 410, error: 'expired' })
  const result = await finish(ticket, [55])
  assert.equal(result.status, 200)
  assert.deepEqual(await finish(ticket, [55]), result)
  assert.deepEqual(await finish(ticket, [56]), { status: 409, error: 'used' })
  assert.deepEqual(await finish(ticket, [55], { name: '新しい名前' }), { status: 409, error: 'used' })
  const pending = await start()
  const race = await Promise.all([finish(pending, [10, 20]), finish(pending, [10, 20, 30])])
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409])
  assert.deepEqual((await board()).rows, race.find((r) => r.status === 200).rows)
})

test('同じ端末はベストだけ。同名の別端末を残し、歴代は通常とクラシックを統合', async (t) => {
  const { start, finish, board } = client(t)
  await finish(await start(), [60, 20])
  const worse = await finish(await start(), [20], { name: '変更' })
  assert.equal(worse.improved, false)
  assert.equal(worse.best, 2)
  assert.equal(worse.rows[0].name, '森のクマ')
  await finish(await start('three', bob), [12, 34], { player: bob })
  const rivals = (await board()).rows
  assert.deepEqual(
    rivals.map((r) => r.rank),
    [1, 1],
  )
  assert.ok(rivals.every((r) => r.name === '森のクマ'))
  assert.equal(rivals.filter((r) => r.mine).length, 1)
  const old = await finish(await start('classic'), [20, 50, 70])
  assert.deepEqual(
    old.rows.map((r) => [r.rank, r.score, r.rule]),
    [
      [1, 3, 'classic'],
      [2, 2, 'three'],
    ],
  )
  assert.equal((await board('all', bob)).rank, 2)
  assert.equal((await board()).best, 2)
})

test('日替わりは同点なら速い人が上。日付は日本時間で変わり、歴代には入らない', async (t) => {
  const { start, finish, board } = client(t)
  await finish(await start('daily'), [100, 300])
  await finish(await start('daily', bob), [100, 200], { player: bob })
  assert.equal((await board('daily')).rank, 2)
  assert.equal((await finish(await start('daily'), [100, 400])).improved, false)
  const fastest = await finish(await start('daily'), [50, 200])
  assert.equal(fastest.improved, true)
  assert.equal(fastest.rank, 1)
  assert.equal((await board('all')).rows.length, 0)
  const midnight = Date.parse('2026-12-25T15:00:00Z')
  const yesterday = await start('daily', alice, midnight - 20000)
  assert.equal(yesterday.day, '2026-12-25')
  assert.deepEqual(await finish(yesterday, [20], {}, midnight), { status: 410, error: 'day' })
  assert.equal((await board('daily', alice, midnight)).rows.length, 0)
  assert.equal((await start('daily', alice, midnight)).day, '2026-12-26')
})

test('経過時間、発行から4時間、成功した判定の順序を検証する', async (t) => {
  const { start, finish, board } = client(t)
  const ticket = await start()
  assert.deepEqual(await finish(ticket, [100], {}, base + 100), { status: 422, error: 'timing' })
  for (const events of [[], [-1], [0, 0, 0, 0], [1990], [false], [1.2], new Array(10001).fill(0)]) {
    assert.deepEqual(await finish(ticket, events), { status: 422, error: 'events' })
  }
  assert.equal((await board()).rows.length, 0)
  assert.equal((await finish(ticket, [100])).status, 200)
  const expired = await start()
  assert.deepEqual(await finish(expired, [10], {}, base + 14400001), { status: 410, error: 'expired' })
})

test('不正なプレイヤー・モード・名前・自己申告点・大きすぎる入力は受け付けない', async (t) => {
  const { start, finish, send, board } = client(t)
  for (const invalid of [{ player: '' }, { v: 2 }, { rule: 'zen' }, { experienced: 'false' }]) {
    const res = await send('start', { rule: 'classic', experienced: false, ...invalid })
    assert.equal(res.status, 400)
  }
  for (const raw of ['{', 'null', 'あ'.repeat(19000)]) {
    assert.equal((await send('start', {}, { raw })).status, 400)
  }
  const ticket = await start()
  for (const name of ['　', '<タグ>', '長'.repeat(13), '木\n森', 12]) {
    assert.equal((await finish(ticket, [1], { name })).status, 400)
  }
  for (const invalid of [{ score: 500 }, { ms: 0 }, { key: 'unknown' }, { key: [ticket.key] }]) {
    assert.deepEqual(await finish(ticket, [1], invalid), { status: 400, error: 'invalid' })
  }
  assert.equal((await board()).rows.length, 0)
  assert.equal((await board('other')).status, 400)
  assert.equal((await send('start', {}, { method: 'GET' })).status, 405)
  assert.equal((await send('start', {}, { method: 'OPTIONS' })).status, 204)
  assert.equal((await send('start', {}, { origin: 'https://other.example' })).status, 403)
})

test('上位20件の表示外でも自分の順位と自己ベストが分かる', async (t) => {
  const { start, finish, board } = client(t)
  await finish(await start(), [30])
  for (let i = 0; i < 20; i++) {
    const player = crypto.randomUUID()
    await finish(await start('three', player), [50, 60], { player, name: '木こり' + i })
  }
  const result = await board()
  assert.equal(result.rank, 21)
  assert.equal(result.best, 1)
  assert.equal(result.rows.length, 20)
  assert.ok(result.rows.every((r) => r.rank === 1 && !r.mine))
})

test('端末ごと・接続元ごとの短時間の過剰発行を制限し、時間経過で再開', async (t) => {
  const { start, send } = client(t)
  for (let i = 0; i < 24; i++) await start()
  const data = { rule: 'three', experienced: false }
  assert.deepEqual(await send('start', data), { status: 429, error: 'busy' })
  for (let i = 25; i < 180; i++) await start('three', crypto.randomUUID())
  assert.deepEqual(await send('start', { ...data, player: bob }), { status: 429, error: 'busy' })
  await start('three', alice, base + 60000)
})

test('遊ぶだけならD1への書き込みも読み出しも発生しない。登録前にBot判定を確認する', async (t) => {
  const { start, finish, env } = client(t)
  const ticket = await start()
  assert.equal(env.DB.calls, 0)
  for (const token of ['', null, undefined, 'unknown', 'wrong-host', 'wrong-action', 'A'.repeat(2049)]) {
    assert.deepEqual(await finish(ticket, [50], { token }), { status: 403, error: 'turnstile' })
  }
  assert.deepEqual(await finish(ticket, [50], { token: 'timeout' }), { status: 503, error: 'unavailable' })
  const [data, sig] = ticket.key.split('.')
  const altered = data + '.' + (sig.startsWith('a') ? 'b' : 'a') + sig.slice(1)
  assert.deepEqual(await finish(ticket, [50], { key: altered }), { status: 410, error: 'expired' })
  assert.equal(env.DB.calls, 0)
  assert.equal((await finish(ticket, [50])).status, 200)
  const values = JSON.stringify(
    ['records', 'receipts'].map((t) => env.DB.sqlite.prepare('SELECT * FROM ' + t).all()),
  )
  for (const hidden of [ip, alice, ticket.key, 'test-widget-token', env.SIGNING_KEY])
    assert.ok(!values.includes(hidden))
})

test('設定されていない認証・通信制限は利用不可。DB障害時も秘密情報を漏らさない', async (t) => {
  const { env } = client(t)
  const url = 'https://ranking.example/api/board'
  for (const option of ['DB', 'SIGNING_KEY', 'TURNSTILE_SECRET', 'RATE_NETWORK', 'RATE_PLAYER']) {
    const res = await worker.fetch(new Request(url), { ...env, [option]: undefined })
    assert.equal(res.status, 503)
  }
  const res = await worker.fetch(new Request(url), {
    ...env,
    DB: {
      prepare() {
        throw Error('sensitive')
      },
    },
  })
  assert.equal(res.status, 503)
  assert.deepEqual(await res.json(), { error: 'unavailable' })
  const foreign = await worker.fetch(new Request(url, { method: 'POST' }), env)
  assert.equal(foreign.status, 403)
})

test('一覧・本人表示を使い回し、新しい登録と15秒経過で再取得。別人の識別に影響しない', async (t) => {
  const { start, finish, board, env } = client(t)
  await board()
  const initial = env.DB.calls
  await board()
  assert.equal(env.DB.calls, initial)
  await board('three', alice, base + 45001)
  assert.ok(env.DB.calls > initial)
  await finish(await start(), [300])
  const after = env.DB.calls
  const list = await board()
  assert.equal(list.rows[0].mine, true)
  assert.equal(env.DB.calls, after)
  assert.equal((await board('three', bob)).rows[0].mine, false)
  const count = env.DB.calls
  await board('three', bob)
  assert.equal(env.DB.calls, count)
})

test('期限切れの使用済み券と7日より前の日替わり記録だけを削除する', async (t) => {
  const { start, finish, env } = client(t)
  const db = env.DB.sqlite
  const day = 86400000
  for (const when of [base, base + day]) {
    await finish(await start('daily', alice, when), [120], {}, when + 30000)
  }
  await finish(await start('three', alice, base + day), [80], {}, base + day + 30000)
  const boards = () =>
    db
      .prepare('SELECT board FROM records ORDER BY board')
      .all()
      .map((a) => a.board)
  assert.deepEqual(boards(), ['all', 'daily:2026-12-25', 'daily:2026-12-26', 'three'])
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM receipts').get().n, 2)
  await worker.scheduled({ scheduledTime: base + 7 * day }, env)
  assert.deepEqual(boards(), ['all', 'daily:2026-12-26', 'three'])
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM receipts').get().n, 0)
})

test('同じリクエストを二重送信しても、使用済みを判定した後は順位を上書きしない', async (t) => {
  const { start, finish, board, env } = client(t)
  const ticket = await start()
  const attempt = await Promise.all([finish(ticket, [30]), finish(ticket, [30])])
  assert.ok(attempt.every((r) => r.improved === true))
  await finish(await start(), [320, 250])
  const again = await finish(ticket, [30])
  assert.equal(again.improved, true)
  assert.equal(again.best, 2)
  assert.equal((await board()).rows.length, 1)
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM receipts').get().n, 2)
})

test('署名鍵が変わると過去の券だけが無効になり、本人の記録は引き続き読める', async (t) => {
  const { start, finish, board, env } = client(t)
  await finish(await start(), [110, 90])
  const previous = await start()
  env.SIGNING_KEY = crypto.randomUUID()
  assert.deepEqual(await finish(previous, [110, 90, 80]), { status: 410, error: 'expired' })
  const recent = await board('three', alice, base + 65000)
  assert.equal(recent.rank, 1)
  assert.equal(recent.best, 2)
  assert.equal(recent.rows[0].mine, true)
})

test('上位圏外の日替わりは、同点かつ同タイムの場合に同順位になる', async (t) => {
  const { start, finish, board } = client(t)
  const players = [alice, bob, ...Array.from({ length: 20 }, () => crypto.randomUUID())]
  for (const [i, player] of players.entries()) {
    await finish(await start('daily', player), [i < 2 ? 300 : 100], { player })
  }
  const last = await board('daily', bob)
  assert.equal(last.rank, 21)
  assert.equal(last.best, 1)
  assert.equal((await board('daily', alice)).rank, 21)
  assert.equal(last.rows.length, 20)
  assert.ok(last.rows.every((row) => row.rank === 1))
})
