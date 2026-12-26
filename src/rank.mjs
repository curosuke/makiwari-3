import { API_ORIGIN, TURNSTILE_SITEKEY } from './rank-config.mjs'
import { seeded } from './replay.mjs'

const offline = 'オフライン版では全国順位を利用できません。公開版で挑戦してください。'
const errors = {
  busy: 'アクセスが集中しています。少し待ってからお試しください。',
  name: 'ニックネームを確認してください。',
  invalid: '登録情報を確認できません。ページを更新して再挑戦してください。',
  events: 'プレイ内容を確認できないため、この記録は登録できません。',
  timing: 'プレイ時間を確認できません。少し待ってからお試しください。',
  used: 'このプレイの記録はすでに登録されています。',
  expired: '登録期限を過ぎました。もう一度プレイしてください。',
  day: '日付が変わったため、前日の記録は登録できません。',
  turnstile: '認証を確認できませんでした。再度お試しください。',
  unavailable: '全国順位に接続できません。時間をおいてお試しください。',
}

export function rankingUnavailable() {
  if (location.origin !== 'https://curosuke.github.io') return offline
  return API_ORIGIN && TURNSTILE_SITEKEY ? '' : '全国順位は準備中です。'
}

let visitor
function playerId() {
  if (visitor) return visitor
  const key = 'maki3.player'
  try {
    const value = localStorage.getItem(key)
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value))
      return (visitor = value)
  } catch {}
  // 保存を拒否したブラウザでも、そのタブを開いている間は同一プレイヤーとして扱う。
  if (crypto.randomUUID) visitor = crypto.randomUUID()
  else {
    // HTTPS でも randomUUID のない旧ブラウザ向けに同じ形式の乱数を作る。
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 15) | 64
    bytes[8] = (bytes[8] & 63) | 128
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    visitor = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join(
      '-',
    )
  }
  try {
    localStorage.setItem(key, visitor)
  } catch {}
  return visitor
}

// API に Cookie や閲覧元の URL は送らない。リクエスト本体の形式は API 側で検証する。
async function request(path, data, signal, timeout = 5000) {
  const unavailable = rankingUnavailable()
  if (unavailable) throw Error(unavailable)
  const controller = new AbortController()
  const abort = () => controller.abort()
  const timer = setTimeout(abort, timeout)
  if (signal?.aborted) abort()
  signal?.addEventListener('abort', abort, { once: true })
  let response, result
  try {
    response = await fetch(API_ORIGIN + '/api/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ v: 1, player: playerId(), ...data }),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
    })
    result = await response.json()
  } catch {
    throw Error(errors.unavailable)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
  if (response.status === 429) throw Error(errors.busy)
  if (!response.ok || !result || result.error) {
    const code = Object.prototype.hasOwnProperty.call(errors, result?.error) ? result.error : 'unavailable'
    const error = Error(errors[code])
    error.final = ['used', 'expired', 'day', 'events'].includes(code)
    throw error
  }
  return result
}

export async function fetchScores(tab, signal) {
  const result = await request('board', { tab }, signal)
  if (!Array.isArray(result.rows)) throw Error(errors.unavailable)
  return result
}

export async function beginRanking(rule, experienced, signal) {
  const ticket = await request('start', { rule, experienced }, signal, 3000)
  const { key, seed, day } = ticket
  if (
    typeof key !== 'string' ||
    !key ||
    !Number.isInteger(seed) ||
    seed < 1 ||
    seed > 0xffffffff ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    ticket.rule !== rule ||
    ticket.experienced !== experienced
  )
    throw Error(errors.unavailable)
  const events = []
  return {
    day,
    source: seeded(seed),
    events,
    async submit(name, token) {
      if (!events.length || events.length > 10000) throw Error(errors.events)
      // 本数・会心数は送らず、サーバー側で同じ出現順と操作から再計算する。
      const receipt = await request('finish', { key, name, events, token }, null, 12000)
      if (!Number.isSafeInteger(receipt.rank) || receipt.rank < 1 || !Number.isSafeInteger(receipt.best))
        throw Error(errors.unavailable)
      return receipt
    },
  }
}
