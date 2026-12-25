import { fetchScores, issueUrl, japanDay, leaderboard } from './rank.mjs'

let cached
const tabs = [
  ['three', '通常'],
  ['daily', '今日の100本'],
  ['all', '歴代'],
]
const seconds = (ms) => (ms / 1000).toFixed(3) + '秒'

function node(parent, tag, text, className) {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (className) el.className = className
  parent.append(el)
  return el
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
  const controls = node(dialog, 'div', '', 'rankTabs')
  const buttons = tabs.map(([key, name]) => {
    const button = node(controls, 'button', name)
    button.onclick = () => {
      tab = key
      show()
    }
    return button
  })
  const explanation = node(dialog, 'p')
  const feedback = node(dialog, 'p', '', 'rankFeedback')
  feedback.setAttribute('role', 'status')
  const list = node(dialog, 'ol')
  list.tabIndex = 0
  const foot = node(dialog, 'div', '', 'rankFoot')
  node(foot, 'span', '自己申告・1人1件・上位20人')
  const reload = node(foot, 'button', '更新')
  reload.onclick = load
  let tab = record?.rule === 'daily' ? 'daily' : record?.rule === 'classic' ? 'all' : 'three'
  let controller, records, error

  if (record) {
    const info = node(dialog, 'div', '', 'rankInfo')
    const url = issueUrl(record)
    if (url) {
      const rule = { classic: 'クラシック', three: '巻き割り3', daily: '今日の100本' }[record.rule]
      node(info, 'strong', rule + '　' + record.score + '本')
      node(
        info,
        'p',
        record.day +
          '　見送り ' +
          record.saved +
          ' 回　会心 ' +
          record.critical +
          ' 回　' +
          seconds(record.ms),
      )
      node(
        info,
        'p',
        '投稿すると、GitHubのユーザー名と上の記録が公開されます。ログイン後、題名と本文を変えずにIssueを作成してください。',
      ).id = 'rankDisclosure'
      const link = node(info, 'a', 'GitHubで投稿内容を確認 ↗')
      link.href = url
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.setAttribute('aria-describedby', 'rankDisclosure')
    } else if (record.rule === 'daily' && record.day !== japanDay()) {
      node(info, 'p', '日付が変わったので、昨日の記録の受付は終了しました。')
    } else {
      node(info, 'p', record.score === 0 ? '1本以上割ると記録を投稿できます。' : 'この記録は投稿できません。')
    }
  } else {
    node(dialog, 'p', '参加するには、プレイ後の記録画面からGitHubで投稿してください。')
  }

  function show() {
    const day = japanDay()
    for (const [i, button] of buttons.entries()) {
      button.setAttribute('aria-pressed', String(tabs[i][0] === tab))
    }
    explanation.textContent = {
      three: '巻き割り3モードの自己ベスト',
      daily: day + '（日本時間） 同じ本数なら合計反応時間の短い順',
      all: 'クラシックと巻き割り3の最高記録',
    }[tab]
    list.replaceChildren()
    list.hidden = true
    feedback.hidden = false
    if (!records) {
      feedback.textContent = error || '記録を集計中…'
      return
    }
    const entries = leaderboard(records, tab, day)
    if (!entries.length) {
      feedback.textContent = 'まだこの部門の投稿はありません。'
      return
    }
    feedback.hidden = true
    list.hidden = false
    for (const row of entries) {
      const li = node(list, 'li')
      if (row.rank <= 3) li.dataset.rank = row.rank
      node(li, 'span', String(row.rank), 'place')
      const player = node(li, 'span', row.login, 'player')
      player.title = row.login
      const result = node(li, 'strong', row.score + '本')
      if (tab === 'daily') node(result, 'small', seconds(row.ms))
      if (tab === 'all') node(result, 'small', row.rule === 'classic' ? 'クラシック' : '巻き割り3')
    }
    list.scrollTop = 0
  }

  async function load() {
    if (reload.disabled) return
    reload.disabled = true
    controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    records = error = null
    show()
    try {
      records = await fetchScores(controller.signal)
      cached = { records, at: Date.now() }
    } catch (e) {
      error =
        e.message === 'limit'
          ? 'GitHubの利用上限に達しました。時間をおいて更新してください。'
          : '記録を取得できませんでした。通信環境を確認して更新してください。'
    } finally {
      clearTimeout(timer)
      reload.disabled = false
      if (dialog.open) show()
    }
  }

  dialog.onkeydown = (e) => e.stopPropagation()
  dialog.onclose = () => {
    controller?.abort()
    dialog.remove()
  }
  dialog.showModal()
  if (cached && Date.now() - cached.at < 120000) {
    records = cached.records
    show()
  } else {
    load()
  }
}
