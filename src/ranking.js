import { fetchScores, rankingUnavailable, RankingError } from './rank.mjs'
import { TURNSTILE_SITEKEY } from './rank-config.mjs'
import { lang, modes } from './i18n.mjs'
import { namePattern } from './nickname.mjs'
import { t } from './lang-rank.mjs'

const tabs = [
  ['three', t('standard')],
  ['daily', modes.daily],
  ['all', t('all')],
]
const timeFormat = new Intl.NumberFormat(lang, {
  useGrouping: false,
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
})
const seconds = (ms) => t('seconds', timeFormat.format(ms / 1000))
const count = (value) => t(value === 1 ? 'countOne' : 'count', value)
const nicknameKey = 'maki3.nickname'
const pending = new WeakMap()
let widgetApi

// 認証スクリプトは登録フォームを開いたときのみ取得し、一覧やプレイには依存させない。
function turnstile() {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile)
  if (!widgetApi) {
    widgetApi = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      const timer = setTimeout(fail, 10000)
      function fail() {
        clearTimeout(timer)
        script.remove()
        widgetApi = null
        reject(Error('turnstile'))
      }
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.onerror = fail
      script.onload = () => {
        clearTimeout(timer)
        if (window.turnstile?.render) resolve(window.turnstile)
        else fail()
      }
      document.head.append(script)
    })
  }
  return widgetApi
}

function node(parent, tag, text, className) {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (className) el.className = className
  parent.append(el)
  return el
}

function message(error, fallback) {
  return error instanceof RankingError ? error.message : fallback
}

// 送信中に閉じて開き直しても、同じプレイの登録処理は一つだけにする。
function register(record, name, token) {
  const entry = { name }
  pending.set(record, entry)
  entry.done = Promise.resolve()
    .then(() => record.submit(name, token))
    .then((receipt) => {
      record.receipt = { ...receipt, name }
      try {
        localStorage.setItem(nicknameKey, name)
      } catch {}
    })
    .catch((error) => {
      if (error.final) {
        record.error = error.message
        record.submit = null
      }
      throw error
    })
    .finally(() => pending.delete(record))
  return entry
}

export function openRanking(gameElement, record = null) {
  if (gameElement.querySelector('#ranking[open]')) return
  const dialog = node(gameElement, 'dialog')
  dialog.id = 'ranking'
  dialog.setAttribute('aria-labelledby', 'rankingTitle')
  const head = node(dialog, 'div', '', 'rankHead')
  node(head, 'h2', t('title')).id = 'rankingTitle'
  const close = node(head, 'button', t('close'))
  close.onclick = () => dialog.close()
  const info = record && node(dialog, 'div', '', 'rankInfo')
  const initial = record?.rule === 'daily' ? 'daily' : record?.rule === 'classic' ? 'all' : 'three'
  let tab = initial
  let controller
  let release = () => {}
  const controls = node(dialog, 'div', '', 'rankTabs')
  const buttons = tabs.map(([key, name]) => {
    const button = node(controls, 'button', name)
    button.onclick = () => {
      if (tab === key) return
      tab = key
      load()
    }
    return button
  })
  const explanation = node(dialog, 'p', '', 'rankExplanation')
  const feedback = node(dialog, 'p', '', 'rankFeedback')
  feedback.setAttribute('role', 'status')
  const list = node(dialog, 'ol')
  list.tabIndex = 0
  list.setAttribute('aria-label', t('list'))
  const foot = node(dialog, 'div', '', 'rankFoot')
  node(foot, 'span', t('top'))
  const reload = node(foot, 'button', t('refresh'))
  reload.onclick = load
  const personal = node(dialog, 'p')
  personal.hidden = true
  if (!record && !rankingUnavailable()) node(dialog, 'p', t('join'))

  function show(rows, error) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(tabs[i][0] === tab)))
    explanation.textContent = {
      three: t('bestThree', modes.three),
      daily: t('bestDaily'),
      all: t('bestAll', modes.classic, modes.three),
    }[tab]
    list.replaceChildren()
    list.hidden = !rows?.length
    feedback.hidden = !list.hidden
    feedback.textContent = error || (!rows ? t('loading') : !rows.length ? t('empty') : '')
    if (list.hidden) return
    for (const row of rows) {
      const li = node(list, 'li')
      if (row.rank <= 3) li.dataset.rank = row.rank
      node(li, 'span', String(row.rank), 'place')
      const player = node(li, 'span', row.name, 'player')
      if (row.mine) {
        li.classList.add('mine')
        node(player, 'span', t('you'))
      }
      const result = node(li, 'strong', count(row.score))
      if (tab === 'daily') node(result, 'small', seconds(row.ms))
      if (tab === 'all') node(result, 'small', modes[row.rule])
    }
    list.scrollTop = 0
  }

  async function load() {
    personal.hidden = true
    controller?.abort()
    controller = new AbortController()
    const request = controller
    reload.disabled = true
    show()
    try {
      const { rows, best, rank } = await fetchScores(tab, request.signal)
      if (controller === request) {
        show(rows)
        if (rank && !rows.some((row) => row.mine)) {
          personal.hidden = false
          personal.textContent = t('personal', count(best), t('place', rank))
        }
      }
    } catch (error) {
      if (controller === request) show(null, message(error, t('loadFailed')))
    } finally {
      if (controller === request) reload.disabled = false
    }
  }

  function confirmScore() {
    const { name, rank, best, improved } = record.receipt
    info.replaceChildren()
    info.classList.add('rankDone')
    info.setAttribute('role', 'status')
    const line = node(info, 'div', '', 'rankSummary')
    node(line, 'span', improved ? t('improved') : t('retained'))
    node(line, 'strong', t('place', rank))
    node(info, 'p', t('receipt', improved ? name : modes[record.rule], count(record.score), count(best)))
  }

  function form() {
    const line = node(info, 'div', '', 'rankSummary')
    node(line, 'span', modes[record.rule])
    node(line, 'strong', count(record.score))
    if (typeof record.submit !== 'function') {
      node(info, 'p', record.error || t('rejected'))
      return
    }
    const signup = node(info, 'form')
    const label = node(signup, 'label', t('nickname'))
    label.htmlFor = 'nickname'
    const counter = node(label, 'span')
    counter.id = 'rankCounter'
    counter.setAttribute('aria-hidden', 'true')
    const fields = node(signup, 'div', '', 'rankFields')
    const input = node(fields, 'input')
    input.id = 'nickname'
    input.maxLength = 48
    input.autocomplete = 'off'
    input.autocapitalize = 'off'
    input.spellcheck = false
    input.enterKeyHint = 'send'
    input.placeholder = t('example')
    input.setAttribute('aria-describedby', 'rankCounter rankDisclosure rankError')
    const submit = node(fields, 'button', t('submit'))
    submit.id = 'submitRank'
    submit.type = 'submit'
    submit.disabled = true
    const error = node(signup, 'p', '', 'rankError')
    error.id = 'rankError'
    error.setAttribute('role', 'alert')
    node(signup, 'p', t('disclosure')).id = 'rankDisclosure'
    const auth = node(signup, 'div', '', 'rankAuth')
    const notice = node(auth, 'p')
    notice.setAttribute('role', 'status')
    const retry = node(auth, 'button', t('verifyAgain'))
    retry.type = 'button'
    retry.hidden = true
    const mount = node(auth, 'div', '', 'rankWidget')
    let token
    async function authorize() {
      release()
      submit.disabled = true
      token = ''
      retry.hidden = true
      auth.hidden = false
      notice.textContent = t('verify')
      let live = true
      let api, id
      release = () => {
        live = false
        if (id != null) {
          try {
            api.remove(id)
          } catch {}
          id = null
        }
        mount.replaceChildren()
      }
      const failed = () => {
        if (!live || !dialog.open) return true
        token = ''
        submit.disabled = true
        notice.textContent = t('verifyFailed')
        retry.hidden = false
        return true
      }
      try {
        api = await turnstile()
        if (!live || !dialog.open) return
        id = api.render(mount, {
          sitekey: TURNSTILE_SITEKEY,
          action: 'rank',
          size: mount.clientWidth < 300 ? 'compact' : 'flexible',
          appearance: 'interaction-only',
          theme: 'light',
          language: lang.toLowerCase(),
          retry: 'never',
          'response-field': false,
          callback: (value) => {
            if (!live || !dialog.open) return
            token = value
            notice.textContent = ''
            retry.hidden = true
            submit.disabled = false
          },
          'error-callback': failed,
          'unsupported-callback': failed,
          'timeout-callback': failed,
          'expired-callback': () => {
            if (!live || !dialog.open) return
            token = ''
            submit.disabled = true
            notice.textContent = t('verifyRefresh')
          },
        })
      } catch {
        failed()
      }
    }
    retry.onclick = authorize
    const normalized = () => input.value.normalize('NFKC').trim()
    input.oninput = () => {
      const length = Array.from(normalized()).length
      counter.textContent = length + ' / 12'
      counter.classList.toggle('tooLong', length > 12)
      input.removeAttribute('aria-invalid')
      error.textContent = ''
      if (!submit.disabled) submit.textContent = t('submit')
    }
    try {
      input.value = localStorage.getItem(nicknameKey) || ''
    } catch {}
    input.oninput()

    async function follow(entry) {
      release()
      token = ''
      auth.hidden = true
      input.value = entry.name
      input.oninput()
      input.blur()
      input.readOnly = submit.disabled = true
      submit.textContent = t('sending')
      error.textContent = ''
      try {
        await entry.done
      } catch (err) {
        if (!dialog.open) return
        if (err.final) {
          signup.remove()
          node(info, 'p', record.error, 'rankError').setAttribute('role', 'alert')
          return
        }
        input.readOnly = false
        submit.textContent = t('retry')
        error.textContent = message(err, t('submitFailed'))
        authorize()
        return
      }
      if (!dialog.open) return
      controller?.abort()
      controller = null
      reload.disabled = false
      tab = initial
      personal.hidden = true
      confirmScore()
      if (Array.isArray(record.receipt.rows)) show(record.receipt.rows)
      else load()
      dialog.scrollTop = 0
    }

    signup.onsubmit = (e) => {
      e.preventDefault()
      if (!token || submit.disabled || record.receipt || pending.has(record)) return
      const name = normalized()
      if (!namePattern.test(name)) {
        input.setAttribute('aria-invalid', 'true')
        error.textContent = !name || Array.from(name).length > 12 ? t('length') : t('characters')
        input.focus()
        return
      }
      follow(register(record, name, token))
    }
    if (pending.has(record)) follow(pending.get(record))
    else authorize()
  }

  // キーボードがレイアウトを変えないスマホでも登録ボタンを表示内に残す。
  const viewport = window.visualViewport
  function resize() {
    if (!viewport || viewport.scale !== 1) return
    dialog.style.setProperty('--rank-top', viewport.offsetTop + 'px')
    dialog.style.setProperty('--rank-height', viewport.height + 'px')
  }
  dialog.onkeydown = (e) => e.stopPropagation()
  dialog.onclose = () => {
    release()
    controller?.abort()
    viewport?.removeEventListener('resize', resize)
    viewport?.removeEventListener('scroll', resize)
    dialog.remove()
  }
  resize()
  viewport?.addEventListener('resize', resize)
  viewport?.addEventListener('scroll', resize)
  dialog.showModal()
  if (record?.receipt) confirmScore()
  else if (record) form()
  load()
}
