import { village, tools, stoke } from './forest.mjs'
import { lang } from './i18n.mjs'
import { v } from './lang-village.mjs'
import { openRanking } from './ranking.js'

const art = (s) =>
  '<svg viewBox="0 0 64 64" stroke="#522c18" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
  s +
  '</svg>'
const implement = (id) => {
  if (id === 'katana')
    return art(
      '<path fill="#eaf9ff" d="M20 38Q40 25 57 4Q53 22 25 44Z"/><path stroke="#547482" d="M24 40Q44 25 52 14"/><path d="M8 52L22 37L27 42L14 58Z" fill="#39576d"/><path stroke="#dfae53" d="M13 48L17 52M17 44L21 48"/><path d="M17 34L30 47" stroke-width="5"/>',
    )
  const head = { stone: '#a69b83', gold: '#ffc130', basic: '#728996', legend: '#4ed6c9' }[id]
  const top =
    id === 'stone'
      ? 'M20 13L34 7L51 11L57 24L50 35L32 32L24 22Z'
      : 'M19 14L29 5Q38 12 56 12Q58 30 43 40Q39 30 27 24Z'
  return art(
    '<path d="M6 51L39 9L45 14L14 58Z" fill="#c27835"/><path d="' +
      top +
      '" fill="' +
      head +
      '"/><path d="M28 14L34 19M46 31L49 26" stroke="#fff5c7"/><path d="M11 45L18 50M16 40L22 44" stroke="#773d22"/>' +
      (id === 'legend' || id === 'gold'
        ? '<path d="M13 5L16 12L22 14L16 16L13 23L10 16L4 14L10 12Z" fill="#ffda47" stroke-width="2"/>'
        : ''),
  )
}
const images = {
  three: implement('basic'),
  classic: art(
    '<path d="M14 15V49C14 60 50 60 50 49V15" fill="#ad5c29"/><path d="M21 26V42M40 38V51M29 31V49" stroke="#753b18"/><ellipse fill="#ffc379" cx="32" cy="16" rx="18" ry="10"/><ellipse fill="none" cx="32" cy="16" rx="10" ry="5" stroke="#bf7235"/>',
  ),
  daily: art(
    '<rect x="8" y="10" width="48" height="45" rx="8" fill="#fffbe9"/><path d="M8 24H56V16Q56 10 48 10H16Q8 10 8 16Z" fill="#f06c36"/><path stroke-width="5" d="M20 6V15M44 6V15"/><path d="M20 39L28 46L44 31" stroke="#548c36" stroke-width="6" fill="none"/>',
  ),
  zen: art(
    '<path d="M21 52Q2 18 56 7Q53 58 21 52Z" fill="#9eca56"/><path d="M10 58L44 23M28 41L24 30M33 35L43 36" fill="none" stroke="#3c682e"/>',
  ),
}

export function wireLodge($, g, p, landscape, real, choose, persist) {
  const activate = (id) => {
    $(id).showModal()
    $(id).scrollTop = 0
  }
  for (const button of $('rulesList').children) {
    const rule = button.dataset.rule
    button.querySelector('span').innerHTML = images[rule]
    button.onclick = () => {
      choose(rule)
      $('rulePicker').close()
    }
  }
  $('chooseRule').onclick = () => {
    for (const btn of $('rulesList').children)
      btn.setAttribute('aria-pressed', String(btn.dataset.rule === g.rule))
    activate('rulePicker')
  }
  $('ruleClose').onclick = () => $('rulePicker').close()
  $('leaders').onclick = () => openRanking($('game'))
  $('postRank').onclick = () => openRanking($('game'), g.publicRecord)
  const view = () => {
    const [min, title] = village[p.level]
    const next = village[p.level + 1]
    $('villageHead').textContent = title
    $('stock').textContent = v('total', p.total.toLocaleString(lang))
    $('nextBuild').textContent = next
      ? v('next', next[1], next[0] - p.total)
      : v('allBuilt')
    $('growth').firstChild.style.width = (next ? ((p.total - min) / (next[0] - min)) * 100 : 100) + '%'
    landscape.postcard($('vista'), real(), p)
    $('auto').checked = p.auto
    $('burn').disabled = p.total === p.fired || p.heat >= 100
    $('heat').firstChild.style.width = p.heat + '%'
    $('flame').style.opacity = p.heat ? 0.4 + p.heat * 0.006 : 0
    $('woodStock').textContent = v('woodStock', p.total - p.fired, p.heat)
    $('goldCount').textContent = v('goldCount', p.gold)
    for (const btn of $('rack').children) {
      const tool = tools.find((t) => t[0] === btn.dataset.axe)
      btn.classList.toggle('locked', !tool[3](p))
      btn.setAttribute('aria-pressed', String(tool[0] === p.axe))
      btn.setAttribute('aria-label', tool[3](p) ? tool[1] : v('locked', tool[1], tool[2]))
    }
  }
  $('village').onclick = () => {
    $('toolHint').textContent = v('hint')
    view()
    activate('lodge')
  }
  $('lodgeClose').onclick = () => $('lodge').close()
  $('auto').onchange = () => {
    p.auto = $('auto').checked
    if (p.auto) stoke(p, 17)
    view()
    persist()
  }
  $('burn').onclick = () => {
    const used = stoke(p, 5)
    $('toolHint').textContent = v('burnt', used)
    view()
    persist()
  }
  for (const [id, name, unlock, available] of tools) {
    const btn = document.createElement('button')
    btn.dataset.axe = id
    btn.title = name
    btn.innerHTML = implement(id) + '<span></span>'
    btn.querySelector('span').textContent = id === 'katana' ? name : v('short_' + id)
    btn.onclick = () => {
      if (!available(p)) {
        $('toolHint').textContent = v('requirement', name, unlock)
        return
      }
      p.axe = g.axe = id
      $('toolHint').textContent = v('equipped', name)
      view()
      persist()
    }
    $('rack').append(btn)
  }
}

export function announce(g) {
  const { phase, kind, rule, score } = g
  if (rule === 'classic') return ''
  if (phase === 'festival')
    return score === 1000
      ? v('journey')
      : rule === 'daily'
        ? v('daily')
        : v('stage' + ((score / 100) % 5 || 5))
  if (rule === 'zen') return score < 1 && phase === 'judge' ? v('zen') : ''
  if (phase === 'hit') {
    if (kind === 'gold') return v('gotGold')
    if (g.perfect) return v('perfect')
    if (kind === 'crate' || kind === 'nested') return v('inside')
    if (kind === 'sacred') return v('split')
  }
  if (phase === 'dent' || phase === 'judge') {
    if (kind === 'giant' || kind === 'sacred')
      return v('remaining', v(kind), g.remaining)
    if (kind === 'gold') return v('goldLog')
    if (score < 3) return v('intro')
    if (score < 18 && !g.sizeLevel && ['blue', 'crate', 'nested', 'costume', 'fake', 'fox'].includes(kind))
      return v(kind)
  }

  return ''
}
