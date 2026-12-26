import { dayKey } from '../src/forest.mjs'

const boards = new WeakMap()
const CACHE_MS = 15_000
const DAY_MS = 86_400_000
const DAILY_DAYS = 7

const boardKey = (tab, day) => (tab === 'daily' ? 'daily:' + day : tab)
const topSQL = `SELECT player,name,rule,score,saved,critical,ms,sort_ms
  FROM records WHERE board=?
  ORDER BY score DESC,sort_ms,updated,player LIMIT 20`

// 短時間だけ、同じWorker内で上位の結果を共用する。本人の識別子はレスポンスに含めない。
async function leaders(db, board, now) {
  let cache = boards.get(db)
  if (!cache) boards.set(db, (cache = new Map()))
  for (const [k, v] of cache) if (now >= v.until) cache.delete(k)
  if (cache.has(board)) return cache.get(board)
  const { results } = await db.prepare(topSQL).bind(board).all()
  let rank = 0
  const leaders = results.map(({ player, sort_ms, ...row }, i) => {
    if (!i || results[i - 1].score !== row.score || results[i - 1].sort_ms !== sort_ms) rank = i + 1
    return { player, ...row, rank }
  })
  const result = { until: now + CACHE_MS, leaders, personal: new Map() }
  // 別の登録が完了してキャッシュを破棄した場合、古いMapは参照されない。
  cache.set(board, result)
  return result
}

// 圏外の本人についてだけ、索引の該当範囲を数える。同点の人は全員同じ順位。
async function outside(db, board, player) {
  const mine = await db
    .prepare('SELECT score,sort_ms FROM records WHERE board=? AND player=?')
    .bind(board, player)
    .first()
  if (!mine) return { rank: null, best: 0 }
  const ahead = await db
    .prepare(
      `SELECT
    (SELECT COUNT(*) FROM records WHERE board=? AND score>?) +
    (SELECT COUNT(*) FROM records WHERE board=? AND score=? AND sort_ms<?) AS count`,
    )
    .bind(board, mine.score, board, mine.score, mine.sort_ms)
    .first()
  return { rank: ahead.count + 1, best: mine.score }
}

export async function scores(db, tab, player, now) {
  const board = boardKey(tab, dayKey(now))
  const { leaders: top, personal } = await leaders(db, board, now)
  const rows = top.map(({ player: id, ...row }) => ({ ...row, mine: player === id }))
  const mine = rows.find((r) => r.mine)
  if (mine || !player) return { rows, rank: mine?.rank ?? null, best: mine?.score ?? 0 }
  if (!personal.has(player)) {
    const status = await outside(db, board, player)
    if (personal.size >= 128) personal.delete(personal.keys().next().value)
    personal.set(player, status)
  }
  return { rows, ...personal.get(player) }
}

function cleanup(db, now, limit) {
  const cutoff = boardKey('daily', dayKey(now - (DAILY_DAYS - 1) * DAY_MS))
  return [
    db
      .prepare('DELETE FROM receipts WHERE ticket IN (SELECT ticket FROM receipts WHERE expires<=? LIMIT ?)')
      .bind(now, limit),
    db
      .prepare(
        `DELETE FROM records WHERE (board,player) IN (
      SELECT board,player FROM records WHERE board>='daily:' AND board<? LIMIT ?)`,
      )
      .bind(cutoff, limit),
  ]
}

export async function prune(db, now) {
  for (let i = 0; i < 8; i++) {
    const results = await db.batch(cleanup(db, now, 256))
    if (results.every((r) => r.meta.changes < 256)) break
  }
}

// 同じ券を同時に送信した場合も、一つのD1バッチ内で最初の登録だけが有効になる。
// 順位表への保存・使用済み記録の作成が途中で失敗した場合はまとめて取り消される。
export async function register(db, game, result, player, name, ticket, receipt, expires, now) {
  const { rule, day } = game
  const { score, saved, critical, ms } = result
  const tab = rule === 'classic' ? 'all' : rule
  const board = boardKey(tab, day)
  const record = (target) =>
    db
      .prepare(
        `INSERT INTO records
      (board,player,name,rule,score,saved,critical,ms,sort_ms,updated,ticket)
    SELECT ?,?,?,?,?,?,?,?,?,?,?
    WHERE NOT EXISTS (SELECT 1 FROM receipts WHERE ticket=?)
    ON CONFLICT(board,player) DO UPDATE SET
      name=excluded.name,rule=excluded.rule,score=excluded.score,saved=excluded.saved,
      critical=excluded.critical,ms=excluded.ms,sort_ms=excluded.sort_ms,
      updated=excluded.updated,ticket=excluded.ticket
    WHERE excluded.score>records.score OR
      (excluded.score=records.score AND excluded.sort_ms<records.sort_ms)`,
      )
      .bind(
        target,
        player,
        name,
        rule,
        score,
        saved,
        critical,
        ms,
        rule === 'daily' ? ms : 0,
        now,
        ticket,
        ticket,
      )
  const batch = await db.batch([
    record(board),
    ...(rule === 'three' ? [record('all')] : []),
    db
      .prepare(
        `INSERT INTO receipts(ticket,receipt,expires,improved)
      VALUES (?,?,?,EXISTS(SELECT 1 FROM records WHERE board=? AND player=? AND ticket=?))
      ON CONFLICT(ticket) DO NOTHING`,
      )
      .bind(ticket, receipt, expires, board, player, ticket),
    ...cleanup(db, now, 4),
    db.prepare('SELECT receipt,improved FROM receipts WHERE ticket=?').bind(ticket),
  ])
  const confirmation = batch.at(-1).results[0]
  if (confirmation?.receipt !== receipt) return null
  boards.delete(db)
  return { ...(await scores(db, tab, player, now)), improved: !!confirmation.improved }
}
