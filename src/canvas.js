import { clamp, smooth } from './game.mjs'
import { pose, frameHeight } from './pose.js'
import { slots } from './pile.js'
import { canvasEffects } from './canvas-effects.js'
import basicSheet from '../assets/poses.webp'
import realSheet from '../assets/forest-poses.webp'
import basicFrames from '../assets/poses.json'
import realFrames from '../assets/forest-poses.json'

const mix = (a, b, t) => a + (b - a) * t

// WebGL 2 が使えないときだけ、同じモデルから書き出したコマをデコードする。
export default async function createCanvas(canvas, real = false) {
  const pitch = real ? 5.5 : 3.2
  const up = 13 / Math.hypot(13, pitch),
    depth = pitch / Math.hypot(13, pitch)
  const frames = real ? realFrames : basicFrames
  const context = canvas.getContext('2d')
  if (!context) throw Error('Canvas 2D を初期化できませんでした')
  const atlas = new Image()
  atlas.src = real ? realSheet : basicSheet
  await atlas.decode()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const effects = canvasEffects()
  let tool
  const art = (kind) => {
    if (frames[kind]) return kind
    // 旧版をキャッシュした端末でも再読み込みまで誤った判定にならない代替。
    return { fake: 'bear', fox: 'blue', costume: 'woodBear', giant: 'fork', sacred: 'fork' }[kind] || 'log'
  }
  const sides = [-1, 1].map((d) => ({ d, stack: slots(d < 0 ? 5293 : 278, real) }))

  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2600000 / w / h))
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
  }

  function sprite(c, key, cx, cy, scale = 1, sy = scale) {
    const [x, y, w, h, dx, dy, unit] = frames[key]
    const a = (scale * w) / unit,
      b = (sy * h) / unit
    c.drawImage(atlas, x, y, w, h, (cx ?? dx) - a / 2, -(cy ?? dy) - b / 2, a, b)
  }
  function shadow(c, x, y, w, h, alpha) {
    if (alpha <= 0) return
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    shade.addColorStop(0, '#45180f')
    shade.addColorStop(0.4, '#45180fc4')
    shade.addColorStop(1, '#45180f00')
    c.globalAlpha = alpha
    c.fillStyle = shade
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function split(c, kind, hit, time) {
    if (hit && time >= 0.253) return
    const index = hit ? 10 * clamp(time / 0.252) : 16 * clamp(time / 0.75)
    for (let j = 0; j < 2; j++) {
      const key = kind + '_' + j + '_'
      const a = frames[key + Math.floor(index)],
        b = frames[key + Math.ceil(index)]
      const x = mix(a[4], b[4], index % 1),
        y = mix(a[5], b[5], index % 1)
      sprite(c, key + Math.round(index), x, y)
    }
  }
  // 使用する積み場所・山の交代・到着時刻は3D版と共通。
  function stackLogs(c, kind, sizeBoost, score, flight, w, h, slide) {
    if (!score) return
    const count = ((score - 1) % 100) + 1
    const arrival = flight < 0 ? 1 : smooth((flight - 0.253) / 0.056)
    const shown = count - 1 + arrival
    if (!shown && flight < 0.253) return
    const open = smooth((w - 8.25) / 1.7)
    const scale = real ? 0.4 + 0.26 * smooth((w - 3.6) / 2) : 0.62 + 0.38 * open
    const offset = Math.min(3.93, w / 2 - (real ? 1.14 : 0.99) * scale) + slide * (w / 2 + 1.6)
    const z = real ? -0.16 : 1 + (1 - open) * (2.43 + clamp((h - 6.05) / 4) * 0.45)
    const radius = Math.max(0.106, Math.min(0.19, 0.84 / (Math.sqrt(shown * 2) + 1.66)))
    const length = (real ? 0.27 : 0.41) + radius * 2.05
    for (const { d, stack } of sides) {
      const span = Math.min(1.04, radius * (1 + Math.sqrt(shown * 1.8))) * scale
      shadow(
        c,
        offset * d,
        depth * (z + (stack[count - 1].layer * length * scale) / 2),
        span * 1.18,
        (real ? 0.31 : 0.18) * scale + (real ? 0.28 : 0.14) * stack[count - 1].layer * scale,
        0.8 * clamp(shown),
      )
      for (let i = 0; i < count; i++) {
        if (i === count - 1 && flight >= 0 && flight < 0.253) break
        const v = i === count - 1 ? arrival : 1
        const item = stack[i]
        const dz = (item.layer * length + item.depth) * scale
        const dx = (item.x * radius + item.layer * d * 0.028) * scale
        const x = d * offset + dx - 0.146 * d * dz
        const y = (z + dz + 0.146 * d * dx) * depth - item.y * radius * scale * up
        c.save()
        const size = (scale * radius) / 0.14
        if (v < 1) {
          // 飛散の最後のコマから、そのまま回転しつつ木口をこちらに向ける。
          const last = kind + (d < 0 ? '_0_10' : '_1_10')
          const [, , , , ax, ay] = frames[last]
          c.translate(mix(ax * sizeBoost, x, v), mix(-0.82 * up - ay * sizeBoost, y, v))
          c.save()
          c.rotate(d * 0.78 * v)
          c.globalAlpha = 1 - smooth((v - 0.42) / 0.5)
          sprite(c, last, 0, 0, mix(sizeBoost, size * 0.54, v), mix(sizeBoost, size * 0.44, v))
          c.restore()
          c.globalAlpha = smooth((v - 0.17) / 0.49)
        } else c.translate(x, y)
        c.rotate((Math.PI - item.roll) * v - d * 0.82 * (1 - v))
        sprite(
          c,
          'pile' + d,
          0,
          0.066 * size * v,
          mix(1.75, size * item.radius, v),
          mix(1.51, (size + (scale * length * (real ? item.length : 1)) / 0.7) * 0.5, v),
        )
        c.restore()
      }
    }
  }
  function compose(c, g, t) {
    const W = c.canvas.width,
      H = c.canvas.height
    const height = frameHeight(W, H, real),
      unit = H / height,
      width = W / unit
    const still = reduced.matches
    const {
      p,
      a,
      kind,
      foxJump,
      peek,
      hit,
      tear,
      party,
      reach,
      lift,
      s,
      joy,
      alarm,
      focus,
      shake,
      axeX,
      axeDrop,
      exit,
      position,
      size,
      angle,
      pile,
    } = pose(g, width, height, still, real)
    const target = art(kind)
    const away = foxJump && p !== 'ready' && party < 0
    tool = g.axe
    const equipped = frames['axe-' + tool + '0'] ? tool : ''
    const stroke = equipped
      ? 'axe-' + equipped + Math.round(s * 12)
      : 'axe' + Math.round(s * (real ? 20 : 15))
    c.save()
    c.imageSmoothingQuality = 'medium'
    c.translate(W / 2, H / 2)
    c.scale(unit, unit)
    c.translate(-shake * 0.52, shake * up)
    if (!real) effects.back(c, t, width, height, still)
    c.save()
    c.translate(0, focus * up)
    if (!real) {
      shadow(c, -1.8, 0, 1.35, 0.22, 0.55)
      if (!away) {
        shadow(c, 1.97, -0.04, 1.29, 0.2, 0.59)
        shadow(c, 2.65, -0.11, 1.02, 0.16, 0.4)
      }
      for (const d of [-1, 1]) {
        shadow(c, -1.85 + d * 0.315, 0.02, 0.53, 0.137, 0.83)
        if (!away) shadow(c, 1.87 + d * 0.236, -0.02, 0.34, 0.096, 0.8)
      }
    }
    shadow(c, 0, 0.015, 1.39, real ? 0.5 : 0.3, 0.8)
    const suffix = equipped ? '-' + equipped : ''
    const man =
      s > 0.03
        ? stroke
        : alarm > 0.2
          ? 'alarm' + suffix
          : joy > 0.54
            ? 'cheer' + suffix
            : !still && Math.abs((t % 3.41) - 1.07) < 0.058
              ? 'blink' + suffix
              : stroke
    const fox =
      reach > 0.045
        ? 'reach' + Math.round(reach * 10)
        : alarm > 0.2
          ? 'shock'
          : joy > 0.125
            ? 'happy' + Math.round(joy * 4)
            : !still && Math.abs((t % 4.05) - 3.67) < 0.055
              ? 'wink'
              : 'reach0'
    if (!real && !away) sprite(c, fox)
    sprite(c, 'base')
    if (p !== 'ready' && p !== 'ending' && party < 0 && !hit && tear < 0 && size > 0) {
      shadow(c, 0, -0.828 * up, 0.63, 0.146, (1 - lift) * 0.56 * (1 - clamp(exit * 4)))
      c.save()
      c.translate(position[0], -position[1] * up + depth * position[2])
      c.rotate(-angle)
      c.scale(size, size)
      const damage = (kind === 'giant' || kind === 'sacred') && frames[kind + g.remaining]
      sprite(
        c,
        damage ? kind + g.remaining : foxJump && alarm > 0.15 && frames.foxAlarm ? 'foxAlarm' : target,
      )
      c.restore()
    }
    if (!real) sprite(c, man)
    if (peek) {
      c.save()
      c.translate(0, -0.82 * up)
      c.scale(peek.size, peek.size)
      sprite(c, art(peek.kind))
      c.restore()
    }
    if (hit || tear >= 0) {
      c.save()
      c.translate(0, -0.82 * up)
      c.scale(size, size)
      split(c, target, hit, hit ? a / 1000 : tear)
      c.restore()
    }
    stackLogs(c, target, size, ...pile)
    if (real) {
      c.save()
      c.translate(axeX, axeDrop * up)
      if (!still && s === 0) c.translate(0, -0.009 * Math.sin(t * 2.45))
      sprite(c, stroke)
      c.restore()
    }
    c.restore()
    effects.front(c, hit ? a / 1000 : -1, tear, party, width, height, still, real, focus)
    c.restore()
  }
  function portrait(kind) {
    const photo = document.createElement('canvas')
    photo.width = photo.height = 320
    const c = photo.getContext('2d')
    c.translate(160, 160)
    c.scale(254, 254)
    sprite(c, art(kind), 0, 0)
    return photo.toDataURL()
  }
  resize()
  return {
    draw(g, t) {
      context.clearRect(0, 0, canvas.width, canvas.height)
      compose(context, g, t)
    },
    printScene(c, score) {
      compose(c, { phase: 'title', kind: 'log', age: 0, score, times: [], axe: tool }, 1.82)
    },
    resize,
    portrait,
    measure() {},
    stats: () => ({ renderer: 'canvas' }),
  }
}
