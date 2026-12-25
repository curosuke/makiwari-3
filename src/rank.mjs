const repository = 'curosuke/makiwari-3'
const names = { classic: 'クラシック', three: '巻き割り3', daily: '今日の100本' }
const schema =
  /^種目 (classic|three|daily)\n挑戦日 (\d{4}-\d{2}-\d{2})\n本数 (\d{1,6})\n見送り (\d{1,7})\n会心 (\d{1,6})\n合計反応時間 (\d{1,11}) ms$/

export function japanDay(now = Date.now()) {
  return new Date(now + 9 * 3600000).toISOString().slice(0, 10)
}

function valid(record) {
  if (!record) return false
  const { rule, day, score, saved, critical, ms } = record
  if (!['classic', 'three', 'daily'].includes(rule)) return false
  if (typeof day !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(day)) return false
  const date = Date.parse(day + 'T00:00:00Z')
  if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== day) return false
  if (![score, saved, critical, ms].every((n) => Number.isSafeInteger(n) && n >= 0)) return false
  return (
    score >= 1 &&
    score <= (rule === 'daily' ? 100 : 999999) &&
    saved <= 3 * (score + 1) &&
    critical <= score &&
    (rule !== 'classic' || critical === 0) &&
    ms <= 10000 * score
  )
}

function title(record) {
  return '【巻き割り3・記録】' + names[record.rule] + ' ' + record.score + '本'
}

// 一行ずつ定型にし、プレイヤー名は投稿元アカウントからのみ取得する。
function body({ rule, day, score, saved, critical, ms }) {
  return [
    '種目 ' + rule,
    '挑戦日 ' + day,
    '本数 ' + score,
    '見送り ' + saved,
    '会心 ' + critical,
    '合計反応時間 ' + ms + ' ms',
  ].join('\n')
}

export function issueUrl(record, today = japanDay()) {
  if (!valid(record) || record.day > today || (record.rule === 'daily' && record.day !== today)) return null
  const url = new URL('https://github.com/' + repository + '/issues/new')
  url.searchParams.set('title', title(record))
  url.searchParams.set('body', body(record))
  return url.href
}

export function readScore(issue) {
  if (!issue || issue.pull_request || issue.user?.type !== 'User') return null
  const login = issue.user.login
  if (typeof login !== 'string' || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login)) return null
  if (typeof issue.body !== 'string' || issue.body.length > 160) return null
  const text = issue.body.replace(/\r\n/g, '\n').trim()
  const fields = text.match(schema)
  if (!fields) return null
  const [, rule, day, score, saved, critical, ms] = fields
  const record = { rule, day, score: +score, saved: +saved, critical: +critical, ms: +ms }
  if (!valid(record) || title(record) !== issue.title || text !== body(record)) return null
  if (typeof issue.created_at !== 'string' || !/^20\d\d-\d\d-\d\dT/.test(issue.created_at)) return null
  const time = Date.parse(issue.created_at)
  if (!Number.isFinite(time)) return null
  const posted = japanDay(time)
  if (day > posted || (rule === 'daily' && day !== posted)) return null
  return { ...record, login, time }
}

// 通常と歴代は本数のみ。日替わりは同本数なら合計反応時間の短い順。
export function leaderboard(records, tab, day) {
  const compare = (a, b) => b.score - a.score || (tab === 'daily' ? a.ms - b.ms : 0)
  const best = new Map()
  for (const r of records) {
    if (tab === 'daily' && (r.rule !== 'daily' || r.day !== day)) continue
    if (tab === 'three' && r.rule !== 'three') continue
    if (tab === 'all' && r.rule === 'daily') continue
    const id = r.login.toLowerCase()
    const old = best.get(id)
    if (!old || (compare(r, old) || r.time - old.time) < 0) best.set(id, r)
  }
  const order = Array.from(best.values()).sort((a, b) => compare(a, b) || a.time - b.time)
  let rank = 0
  return order.slice(0, 20).map((r, i) => {
    if (!i || compare(order[i - 1], r) !== 0) rank = i + 1
    return { ...r, rank }
  })
}

// リンク先は固定。応答内のURLや投稿者が指定したリンクへはアクセスしない。
export async function fetchScores(signal, request = fetch) {
  const scores = []
  for (let page = 1; ; page++) {
    const url =
      'https://api.github.com/repos/' +
      repository +
      '/issues?state=all&sort=created&direction=desc&per_page=100&page=' +
      page
    const response = await request(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-cache',
      signal,
    })
    if (!response.ok) throw Error([403, 429].includes(response.status) ? 'limit' : 'unavailable')
    const issues = await response.json()
    if (!Array.isArray(issues)) throw Error('invalid')
    for (const issue of issues) {
      const row = readScore(issue)
      if (row) scores.push(row)
    }
    if (issues.length < 100 || !response.headers.get('link')?.includes('rel="next"')) return scores
  }
}
