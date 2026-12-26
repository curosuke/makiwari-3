import { gameTitle, lang } from './i18n.mjs'
import { localize, tr } from './lang-ui.mjs'
import { clamp } from './game.mjs'
import { ForestRun, labels, progress, dayKey, bestKey, harvest, band } from './forest.mjs'
import { createLandscape } from './landscape.js'
import { wireLodge, announce } from './lodge.js'
import { setupShare } from './share.js'
import { beginRanking, rankingUnavailable } from './rank.mjs'
import { title } from './mark.js'
import soundBank from './audio.js'
const bank = soundBank()
import createScene from './world.js'
import createCanvas from './canvas.js'
import { loadWood } from './natural.js'
import forest from '../assets/forest.webp'
import forestTall from '../assets/forest-tall.webp'
const $ = (id) => document.getElementById(id)
const load = (key) => {
  try {
    return localStorage.getItem('maki3.' + key)
  } catch {
    return null
  }
}
const save = (key, value) => {
  try {
    localStorage.setItem('maki3.' + key, value)
  } catch {}
}
localize($)
const land = createLandscape($('game'))
const home = progress(load('village'))
const persist = () => save('village', JSON.stringify(home))
const validRule = (r) => Object.prototype.hasOwnProperty.call(labels, r)
const chosen = new URLSearchParams(location.search).get('mode')
const first = validRule(chosen) ? chosen : validRule(load('rule')) ? load('rule') : 'three'
function ruleBest(day = dayKey()) {
  best = Math.max(0, parseInt(load(bestKey(g.rule, day)), 10) || 0)
}
function choose(rule) {
  g.rule = rule
  save('rule', rule)
  if (chosen) {
    const url = new URL(location.href)
    url.searchParams.delete('mode')
    try {
      history.replaceState(null, '', url)
    } catch {}
  }
  ruleBest()
  refresh()
}
let best = 0,
  silent = load('silent') === 'true',
  previous = 0
let scene,
  g,
  t = 0,
  last = performance.now(),
  mode = '',
  ready = false
const panel = $('sheet')
let runRanking = null
const background = $('scenery').querySelector('img')
const phone = $('scenery').querySelector('source')
const lake = background.dataset.src,
  lakeTall = phone.dataset.srcset
const requested = new URLSearchParams(location.search).get('skin')
let real = (requested || load('skin')) === 'real'

async function showSkin() {
  $('game').dataset.skin = real ? 'real' : 'classic'
  for (const button of $('looks').children)
    button.setAttribute('aria-pressed', String(button.dataset.look === $('game').dataset.skin))
  phone.srcset = real ? forestTall : lakeTall
  background.src = real ? forest : lake
  await Promise.all([
    openScene(),
    background.decode().catch(() => {}),
    title($('logo'), real).catch(() => {
      const logo = $('logo')
      if (!logo.hidden) logo.parentElement.append(gameTitle)
      logo.hidden = true
    }),
  ])
}
async function changeSkin(look) {
  if (!ready || g.paused || g.phase !== 'title' || (look === 'real') === real) return
  ready = false
  const loader = $('loading')
  const looks = $('looks')
  looks.setAttribute('aria-busy', 'true')
  loader.classList.add('switching')
  loader.textContent = tr('switching')
  loader.hidden = false
  try {
    $('play').removeEventListener('webglcontextlost', recover)
    scene.dispose?.(true)
    scene = null
    newSurface()
    $('yes').removeAttribute('src')
    $('no').removeAttribute('src')
    $('examples').replaceChildren()
    real = look === 'real'
    await showSkin()
    land.draw(g, t, real, home)
    save('skin', look)
    if (requested) {
      const next = new URL(location.href)
      next.searchParams.delete('skin')
      try {
        history.replaceState(null, '', next)
      } catch {}
    }
    // 画像取得やシェーダーの準備が終わってから、描画面だけを短くフェードさせる。
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $('play').animate?.([{ opacity: 0.25 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' })
    }
    last = performance.now()
    ready = true
    loader.hidden = true
  } catch (e) {
    fail(e)
  } finally {
    looks.removeAttribute('aria-busy')
    loader.classList.remove('switching')
  }
}
function soundLabel() {
  $('audio').classList.toggle('silent', silent)
  $('audio').ariaLabel = $('audio').title = silent ? tr('audioOn') : tr('audioOff')
}
function refresh() {
  $('game').dataset.mode = g.phase
  $('game').dataset.rule = g.rule
  $('ruleText').textContent = labels[g.rule]
  const text = announce(g)
  $('extra').textContent = text
  $('extra').hidden = !text
  $('extra').classList.toggle('critical', g.perfect && g.phase === 'hit')
  $('finale').hidden = g.phase !== 'ending'
  $('strikeZone').hidden = !['three', 'daily'].includes(g.rule) || g.phase !== 'judge'
  $('strikeZone').style.left = (1 - band[1]) * 100 + '%'
  $('strikeZone').style.width = (band[1] - band[0]) * 100 + '%'
  $('record').textContent = best
  $('score').textContent = g.score
  $('goal').hidden = g.rule !== 'daily'
  if (g.phase === 'festival') $('number').textContent = g.score
  $('call').textContent =
    { ready: tr('ready'), miss: g.miss === 'late' ? tr('late') : tr('oops'), fly: tr('safe') }[g.phase] || ''
  $('tip').hidden =
    g.rule !== 'classic' || g.score > 2 || !['feed', 'judge', 'swing', 'hit'].includes(g.phase)
  $('meter').style.visibility =
    g.rule === 'zen' || ['miss', 'result', 'festival', 'ending', 'dent'].includes(g.phase)
      ? 'hidden'
      : 'visible'
}
function transition(p, state) {
  // 予約された連打も実際に振り下ろした時点で記録する。失敗した操作は含めない。
  const events = runRanking?.events
  if (events && events.length <= 10000) {
    if (p === 'swing') events.push(state.times[state.times.length - 1])
    if (p === 'fly') events.push(-1)
  }
  if (p === 'hit' && g.rule !== 'classic') {
    g.honors.push(...harvest(home, g))
    persist()
  }
  if (p === 'hit' && state.score > best) {
    best = state.score
    save(bestKey(g.rule, g.day), best)
  }
  if (p === 'result' && g.rule === 'daily' && g.score === best && best) {
    const key = bestKey(g.rule, g.day) + '.ms'
    if (best > previous || !load(key) || g.ms < Number(load(key))) save(key, g.ms)
  }
  if (!silent && (g.rule !== 'zen' || ['judge', 'swing', 'hit'].includes(p)))
    bank.play(p === 'hit' && g.perfect ? 'critical' : p)
  if (p === 'result') {
    g.publicRecord = {
      rule: g.rule,
      day: g.day,
      score: g.score,
      saved: g.saved,
      critical: g.critical,
      ms: g.rule === 'classic' ? g.times.reduce((a, b) => a + b, 0) : g.ms,
      error: runRanking?.error,
      submit: runRanking?.submit,
    }
    runRanking = null
    menu('result')
  }
  refresh()
}
function menu(kind) {
  mode = kind
  g.paused = true
  panel.dataset.sheet = kind
  $('heading').textContent = {
    help: lang === 'ja' ? 'あそび方' : tr('help'),
    pause: tr('paused'),
    result: g.complete
      ? g.rule === 'daily'
        ? tr('complete')
        : tr('done')
      : g.score > previous
        ? tr('record')
        : tr('result'),
  }[kind]
  $('postRank').hidden = kind !== 'result' || g.rule === 'zen' || g.score === 0
  $('finishZen').hidden = kind !== 'pause' || g.rule !== 'zen'
  $('specialGuide').hidden = g.rule === 'classic'
  $('moreGuide').hidden = g.rule === 'classic' || g.rule === 'zen'
  $('guideExtra').hidden = true
  $('moreGuide').textContent = tr('examples')
  $('guide').classList.remove('showExtra')
  $('specialGuide').textContent = g.rule === 'zen' ? tr('zenHelp') : tr('special') + ' ' + tr('perfect')
  $('guide').classList.toggle('calm', g.rule === 'zen')
  $('results').hidden = kind !== 'result'
  $('shareOpen').hidden = kind !== 'result'
  $('guide').hidden = kind !== 'help'
  $('back').hidden = kind === 'help'
  $('ok').textContent = { help: tr('ok'), pause: tr('resume'), result: tr('retry') }[kind]
  if (kind === 'result') {
    $('reason').textContent = g.complete
      ? labels[g.rule]
      : g.kind === 'fox'
        ? tr('missFox')
        : g.miss === 'plush'
          ? tr('plush')
          : g.kind.startsWith('wood')
            ? tr('missedWood')
            : tr('late')
    $('total').textContent = g.score
    const div = lang === 'ja' ? '　／　' : ' · '
    const between = lang === 'ja' ? '　' : ' · '
    const time = (ms) =>
      (ms / 1000).toLocaleString(lang, { minimumFractionDigits: 3, maximumFractionDigits: 3 })
    $('details').textContent =
      (g.rule === 'zen' ? '' : tr('saved', g.saved) + div) +
      tr('best') +
      ' ' +
      best +
      (lang === 'ja' ? ' ' : '') +
      tr('unit')
    $('prizes').hidden = g.rule === 'classic'
    const prizes = []
    if (g.rule === 'daily') {
      prizes.push(labels.daily + between + g.day)
      let reaction = tr('reaction', time(g.ms))
      if (best === g.score && best)
        reaction += ' (' + tr('fastest', time(Number(load(bestKey(g.rule, g.day) + '.ms')))) + ')'
      prizes.push(reaction)
    }
    prizes.push(
      (g.rule === 'zen' ? '' : tr('critical', g.critical) + between) +
        tr('villageTotal', home.total.toLocaleString(lang)),
    )
    if (g.honors.length) prizes.push(g.honors.join(between))
    $('prizes').textContent = prizes.join('\n')
  }
  panel.showModal()
  panel.scrollTop = 0
}
function dismiss(home = false) {
  panel.close()
  g.paused = false
  last = performance.now()
  if (home) {
    runRanking = g.publicRecord = null
    g.reset()
    ruleBest()
    refresh()
  } else if (mode === 'result') start()
  mode = ''
  document.activeElement.blur()
}
async function start() {
  if (!ready || g.paused || !['title', 'result'].includes(g.phase)) return
  if (!silent) bank.enable()
  document.activeElement.blur()
  const experienced = Number(load('best.three')) >= 15
  const unavailable = rankingUnavailable()
  g.publicRecord = null
  runRanking = unavailable ? { error: unavailable } : null
  if (g.rule !== 'zen' && !unavailable) {
    const waiting = $('rankStart')
    const controller = new AbortController()
    g.paused = true
    $('skipRank').onclick = () => controller.abort()
    waiting.oncancel = (event) => {
      event.preventDefault()
      controller.abort()
    }
    try {
      waiting.showModal()
      runRanking = await beginRanking(g.rule, experienced, controller.signal)
    } catch {
      runRanking = {
        error: controller.signal.aborted ? tr('skipped') : tr('offline'),
      }
    } finally {
      waiting.close()
      $('skipRank').onclick = waiting.oncancel = null
    }
  }
  ruleBest(runRanking?.day)
  previous = best
  last = performance.now()
  g.experienced = experienced
  g.source = runRanking?.source || Math.random
  g.start(runRanking?.day)
  if (document.hidden) pause()
}
function tick(now) {
  if (now <= last) return
  const elapsed = now - last
  last = now
  if (!g.paused) {
    t += Math.min(100, elapsed) / 1000
    const maxStep =
      g.phase === 'judge' ||
      g.phase === 'ready' ||
      g.phase === 'miss' ||
      g.phase === 'festival' ||
      g.phase === 'ending'
        ? 160
        : g.phase === 'swing' || g.phase === 'oops'
          ? 55
          : 82
    g.advance(Math.min(elapsed, maxStep))
  }
}
function draw() {
  if (g.phase !== 'title') {
    const fraction =
      g.phase === 'judge'
        ? clamp(1 - g.age / g.limit)
        : g.phase === 'feed'
          ? clamp((g.age - (g.feint ? 190 : 0)) / 180)
          : 0
    $('meterFill').style.transform = 'scaleX(' + fraction + ')'
    $('meterFill').style.background = g.phase === 'judge' && fraction < 0.28 ? '#ff6336' : '#aee354'
  }
  try {
    land.draw(g, t, real, home)
    scene.draw(g, t)
  } catch (err) {
    if ($('game').dataset.renderer === 'webgl') recover(err)
    else fail(err)
  }
}
function press() {
  if (!ready || g.paused) return
  tick(performance.now())
  if (g.phase === 'title') start()
  else {
    // サーバーの再生と同じ整数ミリ秒で制限時間・会心の境界を判定する。
    if (g.phase === 'judge') g.age = Math.floor(g.age)
    g.press()
  }
}
function pause() {
  if (!g.paused && !['oops', 'miss', 'title', 'result'].includes(g.phase)) menu('pause')
}
function bind(id, action) {
  $(id).onclick = (e) => {
    e.currentTarget.blur()
    action()
  }
}
function wire() {
  wireLodge($, g, home, land, () => real, choose, persist)
  setupShare($, () => ({ game: g, scene, best, draw, background: (c) => land.print(c, g, real, home) }))
  bind('finishZen', () => {
    panel.close()
    g.paused = false
    mode = ''
    g.finish()
  })
  bind('start', start)
  const looks = $('looks')
  for (const button of looks.children) {
    button.onclick = () => changeSkin(button.dataset.look)
    button.onkeydown = (e) => {
      if (!ready || e.repeat || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
      e.preventDefault()
      const next = looks.children[e.key === 'ArrowLeft' ? 0 : 1]
      next.focus({ preventScroll: true })
      next.click()
    }
  }
  bind('pause', pause)
  bind('moreGuide', () => {
    if (!$('examples').children.length) {
      for (const [object, label] of [
        ['costume', tr('costume')],
        ['fake', tr('fake')],
        ['fox', tr('fox')],
        ['giant', tr('giant')],
        ['crate', tr('crate')],
        ['nested', tr('nested')],
      ]) {
        const item = document.createElement('div')
        const icon = document.createElement('img')
        icon.alt = ''
        icon.src = scene.portrait(object)
        item.append(icon, label)
        $('examples').append(item)
      }
      draw()
    }
    const more = $('guideExtra').hidden
    $('guideExtra').hidden = !more
    $('guide').classList.toggle('showExtra', more)
    $('moreGuide').textContent = more ? tr('basics') : tr('examples')
    panel.scrollTop = 0
  })
  bind('help', () => {
    if (!$('yes').src) {
      $('yes').src = scene.portrait('woodBear')
      $('no').src = scene.portrait('bear')
      draw()
    }
    menu('help')
  })
  bind('audio', () => {
    silent = !silent
    save('silent', silent)
    soundLabel()
    if (!silent) bank.enable()
    bank.mute(silent)
    if (!silent) bank.play('tap')
  })
  bind('ok', () => dismiss())
  bind('back', () => dismiss(true))
  $('full').hidden = !document.fullscreenEnabled
  document.addEventListener('fullscreenchange', () => {
    const full = !!document.fullscreenElement
    $('full').title = $('full').ariaLabel = full ? tr('exitFull') : tr('full')
    $('full')
      .querySelector('path')
      .setAttribute(
        'd',
        full ? 'M5 12h7V5m8 0v7h7M5 20h7v7m8 0v-7h7' : 'M12 5H5v7m15-7h7v7M5 20v7h7m8 0h7v-7',
      )
  })
  bind('full', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await $('game').requestFullscreen()
    } catch {
      $('full').hidden = true
    }
  })
  panel.oncancel = (e) => {
    e.preventDefault()
    dismiss(mode === 'result')
  }
  $('game').onpointerdown = (e) => {
    if (e.target !== $('play')) return
    if (ready && g.phase !== 'title' && e.isPrimary && e.button === 0) {
      e.preventDefault()
      press()
    }
  }
  $('game').oncontextmenu = (e) => {
    if (!e.target.closest('input, textarea')) e.preventDefault()
  }
  addEventListener('keydown', (e) => {
    if (!ready || document.querySelector('dialog[open]:not(#sheet)') || e.altKey || e.ctrlKey || e.metaKey)
      return
    if (e.code === 'Space' || e.code === 'Enter') {
      if (e.repeat) {
        e.preventDefault()
        return
      }
      if (document.activeElement.tagName === 'BUTTON') return
      e.preventDefault()
      if (g.paused) dismiss()
      else press()
    } else if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP') && !panel.open) {
      e.preventDefault()
      pause()
    } else if (!e.repeat && e.code === 'KeyP' && mode === 'pause') {
      e.preventDefault()
      dismiss()
    }
  })
  addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  addEventListener('resize', () => {
    if (ready) {
      land.resize()
      scene.resize()
      draw()
    }
  })
}
// WebGL コンテキスト取得後は同じ要素に 2D を割り当てられないため入れ替える。
function newSurface() {
  const canvas = $('play')
  const fresh = canvas.cloneNode(false)
  fresh.removeAttribute('data-engine')
  canvas.replaceWith(fresh)
  return fresh
}
async function useCanvas() {
  scene = await createCanvas(newSurface(), real)
  $('game').dataset.renderer = 'canvas'
  scene.draw(g, t)
}
async function openScene() {
  if (new URLSearchParams(location.search).get('lite') !== '1') {
    try {
      const canvas = $('play')
      const gl =
        canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' }) ||
        canvas.getContext('webgl2', { alpha: true })
      if (gl) {
        scene = createScene(canvas, gl, real ? await loadWood() : undefined)
        scene.draw(g, t)
        if (gl.isContextLost()) throw Error('WebGL 初回描画が中断されました')
        $('game').dataset.renderer = 'webgl'
        canvas.addEventListener('webglcontextlost', recover, { once: true })
        return
      }
    } catch (e) {
      console.warn('3D 描画を開始できないため軽量表示を使います', e)
      scene?.dispose?.()
    }
  }
  await useCanvas()
}
async function recover(err) {
  if ($('game').dataset.renderer !== 'webgl') return
  $('game').dataset.renderer = 'switching'
  ready = false
  const loader = $('loading')
  loader.textContent = tr('lite')
  loader.hidden = false
  console.warn('軽量表示に切り替えます', err)
  try {
    pause()
    scene.dispose?.()
    await useCanvas()
    last = performance.now()
    ready = true
    loader.hidden = true
  } catch (e) {
    fail(e)
  }
}
function fail(err) {
  ready = false
  console.error(err)
  const loader = $('loading')
  loader.hidden = false
  loader.textContent = tr('failed')
  const retry = document.createElement('a')
  const url = new URL(location.href)
  url.searchParams.set('lite', '1')
  retry.href = url.href
  retry.textContent = tr('reload')
  loader.append(retry)
}
async function init() {
  g = new ForestRun(Math.random, transition)
  g.rule = first
  g.axe = home.axe
  ruleBest()
  land.resize()
  soundLabel()
  refresh()
  await Promise.all([showSkin(), document.fonts?.ready?.catch(() => {})])
  ready = true
  wire()
  $('loading').hidden = true
  let manual = false
  if (PREVIEW)
    window.qa = {
      g,
      home,
      choose,
      freeze() {
        manual = true
        draw()
      },
      show(p, k, a, time = 1.65) {
        manual = true
        g.phase = p
        g.kind = k
        g.age = a
        t = time
        refresh()
        draw()
        return scene.stats()
      },
      draw,
      advance(ms) {
        g.advance(ms)
        t += ms / 1000
        draw()
      },
      live() {
        last = performance.now()
        manual = false
      },
    }
  function frame() {
    const at = performance.now()
    if (ready && !manual && !g.paused && (g.phase !== 'title' || at - last > 30)) {
      if (g.phase !== 'title') scene.measure(at - last)
      tick(at)
      draw()
    }
    requestAnimationFrame(frame)
  }
  last = performance.now()
  requestAnimationFrame(frame)
}
init().catch(fail)
