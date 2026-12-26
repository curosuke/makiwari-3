import { fetchScores, rankingUnavailable } from './rank.mjs'
import { TURNSTILE_SITEKEY } from './rank-config.mjs'

const tabs = [
  ['three', '通常'],
  ['daily', '今日の100本'],
  ['all', '歴代'],
]
const modes = { three: '薪割り３', daily: '今日の100本', classic: 'クラシック' }
const seconds = (ms) => (ms / 1000).toFixed(3) + '秒'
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
  return typeof error?.message === 'string' && /[ぁ-んァ-ヶ]/.test(error.message)
    ? error.message.slice(0, 100)
    : fallback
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
  node(head, 'h2', '全国ランキング').id = 'rankingTitle'
  const close = node(head, 'button', '閉じる')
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
  list.setAttribute('aria-label', '全国順位')
  const foot = node(dialog, 'div', '', 'rankFoot')
  node(foot, 'span', 'ブラウザごとのベスト・上位20人')
  const reload = node(foot, 'button', '更新')
  reload.onclick = load
  const personal = node(dialog, 'p')
  personal.hidden = true
  if (!record && !rankingUnavailable()) node(dialog, 'p', 'プレイ後の記録画面から参加できます。')

  function show(rows, error) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(tabs[i][0] === tab)))
    explanation.textContent = {
      three: '薪割り３モードの最高記録',
      daily: '同じ本数なら合計反応時間が短い順。午前0時に更新（日本時間）',
      all: 'クラシックと薪割り３の最高記録',
    }[tab]
    list.replaceChildren()
    list.hidden = !rows?.length
    feedback.hidden = !list.hidden
    feedback.textContent =
      error || (!rows ? '順位を読み込み中…' : !rows.length ? 'まだ記録がありません。' : '')
    if (list.hidden) return
    for (const row of rows) {
      const li = node(list, 'li')
      if (row.rank <= 3) li.dataset.rank = row.rank
      node(li, 'span', String(row.rank), 'place')
      const player = node(li, 'span', row.name, 'player')
      if (row.mine) {
        li.classList.add('mine')
        node(player, 'span', 'あなた')
      }
      const result = node(li, 'strong', row.score + '本')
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
          personal.textContent = 'あなたのベスト　' + best + '本　全国 ' + rank + '位'
        }
      }
    } catch (error) {
      if (controller === request)
        show(null, message(error, '順位を取得できませんでした。「更新」で再試行できます。'))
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
    node(line, 'span', improved ? '自己ベスト更新！' : '自己ベストを維持')
    node(line, 'strong', '全国 ' + rank + '位')
    node(
      info,
      'p',
      (improved ? name : modes[record.rule]) + '　今回 ' + record.score + '本　ベスト ' + best + '本',
    )
  }

  function form() {
    const line = node(info, 'div', '', 'rankSummary')
    node(line, 'span', modes[record.rule])
    node(line, 'strong', record.score + '本')
    if (typeof record.submit !== 'function') {
      node(info, 'p', record.error || 'この記録は登録できません。')
      return
    }
    const signup = node(info, 'form')
    const label = node(signup, 'label', 'ニックネーム')
    label.htmlFor = 'nickname'
    const counter = node(label, 'span')
    counter.setAttribute('aria-hidden', 'true')
    const fields = node(signup, 'div', '', 'rankFields')
    const input = node(fields, 'input')
    input.id = 'nickname'
    input.maxLength = 48
    input.autocomplete = 'off'
    input.autocapitalize = 'off'
    input.spellcheck = false
    input.enterKeyHint = 'send'
    input.placeholder = '例　森のたぬき'
    input.setAttribute('aria-describedby', 'rankDisclosure rankError')
    const submit = node(fields, 'button', '登録する')
    submit.id = 'submitRank'
    submit.type = 'submit'
    submit.disabled = true
    const error = node(signup, 'p', '', 'rankError')
    error.id = 'rankError'
    error.setAttribute('role', 'alert')
    node(
      signup,
      'p',
      '名前と記録を公開し、判定用に反応時間を送信します。個人情報は入力しないでください。',
    ).id = 'rankDisclosure'
    const auth = node(signup, 'div', '', 'rankAuth')
    const notice = node(auth, 'p')
    notice.setAttribute('role', 'status')
    const retry = node(auth, 'button', '再認証')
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
      notice.textContent = '不正投稿の防止のため認証中…'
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
        notice.textContent = '認証に失敗しました。'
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
          language: 'ja',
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
            notice.textContent = '認証を更新中…'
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
      if (!submit.disabled) submit.textContent = '登録する'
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
      submit.textContent = '確認中…'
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
        submit.textContent = '再試行'
        error.textContent = message(err, '登録を確認できませんでした。もう一度お試しください。')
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
      if (!/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々A-Za-z0-9 _-]{1,12}$/u.test(name)) {
        input.setAttribute('aria-invalid', 'true')
        error.textContent =
          !name || Array.from(name).length > 12
            ? 'ニックネームは1〜12文字で入力してください。'
            : '日本語・英数字・空白・「_」「-」が使えます。'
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
