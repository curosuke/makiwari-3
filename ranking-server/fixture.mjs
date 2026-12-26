// Node専用。テスト用のD1とSiteverify。Workerの依存関係から分離して外部通信を行わない。
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { handle, unavailable } from './api.mjs'
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

function database(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(schema)
  return {
    sqlite: db,
    calls: 0,
    prepare(sql) {
      this.calls++
      const statement = db.prepare(sql)
      return {
        bind(...args) {
          return {
            first: () => statement.get(...args) ?? null,
            all() {
              if (/^\s*(SELECT|WITH)\b/i.test(sql))
                return { results: statement.all(...args), meta: { changes: 0 } }
              const { changes } = statement.run(...args)
              return { results: [], meta: { changes } }
            },
          }
        },
      }
    },
    batch(statements) {
      db.exec('BEGIN')
      try {
        const result = statements.map((s) => s.all())
        db.exec('COMMIT')
        return result
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
}

function limiter(limit, clock) {
  const calls = new Map()
  return {
    limit({ key }) {
      const now = clock()
      const bucket = calls.get(key)?.filter((t) => t > now - 60000) ?? []
      bucket.push(now)
      calls.set(key, bucket)
      return { success: bucket.length <= limit }
    },
  }
}

export function createFixture(t) {
  let clock
  const env = {
    DB: database(t),
    RATE_NETWORK: limiter(180, () => clock),
    RATE_PLAYER: limiter(24, () => clock),
    SIGNING_KEY: crypto.randomUUID(),
    TURNSTILE_SECRET: 'fixture-only',
  }
  async function verify(url, opts) {
    if (
      url !== 'https://challenges.cloudflare.com/turnstile/v0/siteverify' ||
      opts.method !== 'POST' ||
      opts.redirect !== 'manual' ||
      JSON.parse(opts.body).secret !== 'fixture-only'
    )
      throw Error('検証先が不正')
    const token = JSON.parse(opts.body).response
    if (token === 'timeout') throw Error('通信失敗')
    return Response.json({
      success: ['test-widget-token', 'wrong-host', 'wrong-action'].includes(token),
      action: token === 'wrong-action' ? 'other' : 'rank',
      hostname: token === 'wrong-host' ? 'other.example' : 'curosuke.github.io',
    })
  }
  async function request(req, now = Date.now()) {
    clock = now
    try {
      return await handle(req, env, () => now, verify)
    } catch (err) {
      if (err.message === '通信失敗') return unavailable()
      throw err
    }
  }
  request.env = env
  return request
}
