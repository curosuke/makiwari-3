import { Run, clamp } from './game.mjs'
import { setupShare } from './share.js'
import { title } from './mark.js'
import soundBank from './audio.js'
const bank = soundBank()
import createScene from './world.js'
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
let best = Math.max(0, parseInt(load('best'), 10) || 0),
  silent = load('silent') === 'true',
  previous = 0
let scene,
  g,
  t = 0,
  last = performance.now(),
  mode = '',
  ready = false
const panel = $('sheet')
function soundLabel() {
  $('audio').classList.toggle('silent', silent)
  $('audio').ariaLabel = $('audio').title = silent ? '音を出す' : '音を消す'
}
function refresh() {
  $('game').dataset.mode = g.phase
  $('record').textContent = best
  $('score').textContent = g.score
  if (g.phase === 'festival') $('number').textContent = g.score
  $('call').textContent =
    { ready: 'よーい！', miss: g.miss === 'late' ? '時間切れ！' : 'おっと！', fly: 'セーフ！' }[g.phase] || ''
  $('tip').hidden = g.score > 2 || !['feed', 'judge', 'swing', 'hit'].includes(g.phase)
  $('meter').style.visibility = ['miss', 'result', 'festival'].includes(g.phase) ? 'hidden' : 'visible'
}
function transition(p, state) {
  if (p === 'hit' && state.score > best) {
    best = state.score
    save('best', best)
  }
  if (!silent) bank.play(p)
  if (p === 'result') menu('result')
  refresh()
}
function menu(kind) {
  mode = kind
  g.paused = true
  $('heading').textContent = {
    help: 'あそび方',
    pause: 'ひと休み',
    result: g.score > previous ? '新記録！' : '今回の記録',
  }[kind]
  $('results').hidden = kind !== 'result'
  $('shareOpen').hidden = kind !== 'result'
  $('guide').hidden = kind !== 'help'
  $('back').hidden = kind === 'help'
  $('ok').textContent = { help: 'わかった', pause: 'つづける', result: 'もう一度' }[kind]
  if (kind === 'result') {
    $('reason').textContent =
      g.miss === 'plush'
        ? 'ぬいぐるみを割っちゃった！'
        : g.kind.startsWith('wood')
          ? '木彫りも薪！ 次は割ろう。'
          : '時間切れ！'
    $('total').textContent = g.score
    $('details').textContent = '見送り ' + g.saved + ' 回　／　ベスト ' + best + ' 本'
  }
  panel.showModal()
}
function dismiss(home = false) {
  panel.close()
  g.paused = false
  last = performance.now()
  if (home) {
    g.reset()
    refresh()
  } else if (mode === 'result') start()
  mode = ''
  document.activeElement.blur()
}
function start() {
  if (!silent) bank.enable()
  previous = best
  last = performance.now()
  g.start()
  document.activeElement.blur()
}
function tick(now) {
  if (now <= last) return
  const elapsed = now - last
  last = now
  if (!g.paused) {
    t += Math.min(100, elapsed) / 1000
    const maxStep =
      g.phase === 'judge' || g.phase === 'ready' || g.phase === 'miss' || g.phase === 'festival'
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
      g.phase === 'judge' ? clamp(1 - g.age / g.limit) : g.phase === 'feed' ? clamp(g.age / 180) : 0
    $('meterFill').style.transform = 'scaleX(' + fraction + ')'
    $('meterFill').style.background = g.phase === 'judge' && fraction < 0.28 ? '#ff6336' : '#aee354'
  }
  scene.draw(g, t)
}
function press() {
  if (!ready || g.paused) return
  tick(performance.now())
  if (g.phase === 'title') start()
  else g.press()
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
  setupShare($, () => ({ game: g, scene, best, draw }))
  bind('start', start)
  bind('pause', pause)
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
    $('full').title = $('full').ariaLabel = full ? '全画面を終了' : '全画面'
    $('full')
      .querySelector('path')
      .setAttribute('d', full ? 'M5 12h7V5m8 0v7h7M5 20h7v7m8 0v-7h7' : 'M12 5H5v7m15-7h7v7M5 20v7h7m8 0h7v-7')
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
  $('play').onpointerdown = (e) => {
    if (g.phase !== 'title' && e.isPrimary && e.button === 0) {
      e.preventDefault()
      press()
    }
  }
  $('game').oncontextmenu = (e) => e.preventDefault()
  addEventListener('keydown', (e) => {
    if (!ready || $('shareSheet').open || e.altKey || e.ctrlKey || e.metaKey) return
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
    scene.resize()
    draw()
  })
}
async function init() {
  g = new Run(Math.random, transition)
  scene = createScene($('play'))
  soundLabel()
  refresh()
  draw()
  await Promise.all([
    title($('logo')),
    document.fonts.ready,
    document
      .querySelector('picture img')
      .decode()
      .catch(() => {}),
  ])
  ready = true
  wire()
  $('loading').hidden = true
  let manual = false
  if (PREVIEW)
    window.qa = {
      g,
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
    if (!manual && !g.paused && (g.phase !== 'title' || at - last > 30)) {
      if (g.phase !== 'title') scene.measure(at - last)
      tick(at)
      draw()
    }
    requestAnimationFrame(frame)
  }
  last = performance.now()
  requestAnimationFrame(frame)
}
init().catch((err) => {
  console.error(err)
  $('loading').textContent = '読み込みに失敗しました。WebGL 2 対応のブラウザで開いてください。'
})
