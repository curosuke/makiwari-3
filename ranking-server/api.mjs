import { replay } from '../src/replay.mjs'
import { dayKey } from '../src/forest.mjs'
import { register, scores } from './standings.mjs'

const HOST = 'curosuke.github.io'
const ORIGIN = 'https://' + HOST
const TTL = 4 * 3600000
const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/
const namePattern = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々A-Za-z0-9 _-]{1,12}$/u
const headers = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  Vary: 'Origin',
}
const answer = (obj, status = 200) => Response.json(obj, { status, headers })
const failure = (error, status = 400) => answer({ error }, status)
export const unavailable = () => failure('unavailable', 503)

const utf8 = new TextEncoder()
function encode(data) {
  return btoa(String.fromCharCode(...new Uint8Array(data)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}
function decode(s) {
  return Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
}
async function sign(key, value) {
  return encode(await crypto.subtle.sign('HMAC', key, utf8.encode(value)))
}

// 署名に発行条件と利用者を含める。遊ぶだけのときはD1にアクセスしない。
async function issue(key, input, player, now) {
  const { rule, experienced } = input
  if (!['three', 'classic', 'daily'].includes(rule) || typeof experienced !== 'boolean')
    return failure('invalid')
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1
  const data = encode(utf8.encode(JSON.stringify([now, rule, experienced, seed, crypto.randomUUID()])))
  const proof = await sign(key, 'ticket:' + player + ':' + data)
  return answer({ key: data + '.' + proof, day: dayKey(now), seed, rule, experienced })
}

async function unpack(key, player, ticket) {
  const [data, proof] = ticket.split('.')
  const bytes = decode(proof)
  if (
    encode(bytes) !== proof ||
    !(await crypto.subtle.verify('HMAC', key, bytes, utf8.encode('ticket:' + player + ':' + data)))
  )
    return null
  const [created, rule, experienced, seed] = JSON.parse(new TextDecoder().decode(decode(data)))
  return { created, rule, experienced, seed, day: dayKey(created) }
}

// Bot判定は常にサーバーから確認する。通信失敗時や鍵の設定漏れでは受理しない。
async function verify(token, secret, request) {
  if (typeof token !== 'string' || !token || token.length > 2048) return false
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await request('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Workerでは自動転送を止め、3xxと異常な応答はすべて拒否する。
      redirect: 'manual',
      signal: controller.signal,
      body: JSON.stringify({ secret, response: token }),
    })
    if (!response.ok && response.status !== 400) throw Error('siteverify')
    const check = await response.json()
    if (check['error-codes']?.some((code) => ['missing-input-secret', 'invalid-input-secret', 'internal-error'].includes(code)))
      throw Error('siteverify')
    return response.ok && check.success === true && check.hostname === HOST && check.action === 'rank'
  } finally {
    clearTimeout(timeout)
  }
}

async function submit(env, key, input, player, clock, request) {
  const now = clock()
  if (
    typeof input.key !== 'string' ||
    !/^[\w-]{60,220}\.[\w-]{43}$/.test(input.key) ||
    typeof input.name !== 'string' ||
    input.name.length > 48
  )
    return failure('invalid')
  if (Object.keys(input).some((k) => !['key', 'events', 'player', 'name', 'v', 'token'].includes(k)))
    return failure('invalid')
  const name = input.name.normalize('NFKC').trim()
  if (!namePattern.test(name)) return failure('name')
  const events = input.events
  if (!Array.isArray(events) || !events.length || events.length > 10000 || !events.every(Number.isInteger))
    return failure('events', 422)
  const game = await unpack(key, player, input.key)
  if (!game || now < game.created || game.created + TTL <= now) return failure('expired', 410)
  if (game.rule === 'daily' && game.day !== dayKey(now)) return failure('day', 410)
  if (!(await verify(input.token, env.TURNSTILE_SECRET, request))) return failure('turnstile', 403)
  let result
  try {
    result = replay(game, events)
  } catch {
    return failure('events', 422)
  }
  if (now - game.created < result.minTime) return failure('timing', 422)
  const receipt = await sign(key, 'receipt:' + JSON.stringify([name, events]))
  const ticket = await sign(key, 'used:' + input.key)
  // 認証の待機中に日付・期限をまたいだ場合も、前日の記録を混ぜない。
  const accepted = clock()
  if (game.created + TTL <= accepted) return failure('expired', 410)
  if (game.rule === 'daily' && game.day !== dayKey(accepted)) return failure('day', 410)
  const status = await register(
    env.DB,
    game,
    result,
    player,
    name,
    ticket,
    receipt,
    game.created + TTL,
    accepted,
  )
  return status ? answer(status) : failure('used', 409)
}

async function body(req, max) {
  if (Number(req.headers.get('Content-Length')) > max) return null
  const reader = req.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let raw = '',
    bytes = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if ((bytes += value.byteLength) > max) {
      await reader.cancel()
      return null
    }
    raw += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(raw + decoder.decode())
  } catch {
    return null
  }
}

const tabs = ['three', 'all', 'daily']
export async function handle(req, env, clock = Date.now, request = (url, init) => fetch(url, init)) {
  const now = clock()
  const url = new URL(req.url)
  const path = url.pathname
  if (!['/api/start', '/api/board', '/api/finish'].includes(path)) return failure('invalid', 404)
  const origin = req.headers.get('origin')
  if (origin !== ORIGIN && !(req.method === 'GET' && !origin)) return failure('origin', 403)
  if (req.method === 'OPTIONS')
    return new Response(null, {
      status: 204,
      headers: {
        ...headers,
        'Access-Control-Allow-Methods': 'POST, GET',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    })
  const publicBoard = path === '/api/board' && req.method === 'GET'
  if (!publicBoard && req.method !== 'POST') return failure('method', 405)
  if (
    !env.DB ||
    typeof env.SIGNING_KEY !== 'string' ||
    env.SIGNING_KEY.length < 32 ||
    typeof env.TURNSTILE_SECRET !== 'string' ||
    !env.TURNSTILE_SECRET.trim() ||
    !env.RATE_NETWORK ||
    !env.RATE_PLAYER
  )
    return unavailable()

  // 同一端末だけでなく、端末を変えた連投も入口で制限する。生IPはDBにも返答にも残さない。
  const key = await crypto.subtle.importKey(
    'raw',
    utf8.encode(env.SIGNING_KEY),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
  const ip = req.headers.get('CF-Connecting-IP') || 'unknown'
  const network = await sign(key, 'network:' + dayKey(now) + ':' + ip)
  if (!(await env.RATE_NETWORK.limit({ key: path + ':' + network })).success) return failure('busy', 429)
  if (publicBoard) {
    const tab = url.searchParams.get('tab') || 'three'
    if (!tabs.includes(tab)) return failure('invalid')
    return answer(await scores(env.DB, tab, '', now))
  }
  const input = await body(req, path === '/api/finish' ? 56000 : 512)
  if (input?.v !== 1 || typeof input.player !== 'string' || !uuid.test(input.player))
    return failure('invalid')
  // ランダムIDのハッシュは署名鍵と独立させ、鍵を更新しても自己ベストを引き継ぐ。
  const player = encode(await crypto.subtle.digest('SHA-256', utf8.encode('player:' + input.player)))
  if (!(await env.RATE_PLAYER.limit({ key: path + ':' + player })).success) return failure('busy', 429)
  if (path === '/api/start') return issue(key, input, player, clock())
  if (path === '/api/finish') return submit(env, key, input, player, clock, request)
  if (tabs.includes(input.tab)) return answer(await scores(env.DB, input.tab, player, clock()))
  return failure('invalid')
}
