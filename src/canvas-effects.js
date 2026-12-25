import { smooth } from './game.mjs'
import { cotton } from './particles.js'
import { rng } from './timber.js'

const { cos, sin } = Math
const foliage = ['#f16e1b', '#ffad19', '#f9cc39', '#eb5321']
const bark = ['#ffbe63', '#ffe497', '#e28235', '#ac5328']
const paper = ['#f64d22', '#ffcf15', '#fff194', '#28b49d', '#ff8332', '#fff8dd']
const project = (h, y, z) => ((h > 10 ? 1.69 : 1.39) - y) * 0.971 + z * 0.239
const sign = (i) => (i % 2 ? 1 : -1)

export function canvasEffects() {
  // 固定の乱数列から毎フレーム位置を求め、停止・再開や画面回転で軌道を変えない。
  const rand = rng(62109)
  const seeds = Array.from({ length: 146 }, () => Array.from({ length: 8 }, rand))
  const leaf = new Path2D(
    'M0 .5L.06 .33 .34 .38 .29 .28 .54 .08 .43 .03 .49 -.15 .32 -.1 .3 -.22 .15 -.04 .22 -.4 .12 -.34 0 -.61 -.12 -.34 -.22 -.4 -.15 -.04 -.3 -.22 -.32 -.1 -.49 -.15 -.43 .03 -.54 .08 -.29 .28 -.34 .38 -.06 .33Z',
  )
  const star = new Path2D('M0 -.5 Q.035 -.035 .5 0 Q.035 .035 0 .5 Q-.035 .035 -.5 0 Q-.035 -.035 0 -.5Z')
  const chip = new Path2D('M-.17 -.35L.14 -.52 .19 .31 -.12 .5Z')
  const ray = new Path2D('M-.04 -.1L0 -.5 .04 -.1Z')
  let fibre
  const tuft = new Path2D()
  tuft.arc(0, 0, 1, 0, Math.PI * 2)
  const strip = new Path2D()
  strip.rect(-0.042, -0.078, 0.084, 0.156)

  function stamp(ctx, path, color, x, y, angle, sx, sy) {
    if (Math.abs(sx) < 0.001 || Math.abs(sy) < 0.001) return
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(sx, sy)
    ctx.fillStyle = color
    ctx.fill(path)
    ctx.restore()
  }
  function back(ctx, t, w, h, still) {
    if (still) return
    for (let i = 0; i < 10; i++) {
      const [a, b, c, d, e] = seeds[i]
      const p = (i * 0.143 + t * (0.052 + 0.077 * a)) % 1
      const x = sign(i) * w * (0.303 + 0.219 * c + 0.074 * sin(t * 1.9 + 17 * a))
      const y = h * (0.54 - p * 0.98) + 1.06 + 0.21 * sin(t * 2 + 5 * c)
      const s = (0.087 + d * 0.166) * smooth(p * 10) * smooth((1 - p) * 10)
      stamp(
        ctx,
        leaf,
        foliage[i % 4],
        x,
        project(h, y, -1.46),
        0.5 + t * (1 + e * 3),
        s * cos(3 * b + t * 0.9),
        s,
      )
    }
    for (let i = 0; i < 12; i++) {
      const [a, , c, d, e] = seeds[i]
      const s = Math.max(0, cos(t * (1.8 + c * 3) + 10 * a)) ** 12
      const y = w / h <= 0.8 ? 0.513 + e * 0.042 : 0.468 + e * 0.072
      stamp(
        ctx,
        star,
        '#ffffdc',
        w * (d - 0.47) * 0.51,
        project(h, (0.5 - y) * h + 1.15, -1.18),
        0,
        0.137 * s,
        0.18 * s,
      )
    }
  }
  function flash(ctx, t, h) {
    ctx.save()
    ctx.translate(0, project(h, 1.76, 0.52))
    ctx.scale(0.76 + t * 8, 0.76 + t * 8)
    ctx.globalAlpha *= 0.92 * (1 - t / 0.14) ** 1.6
    ctx.globalCompositeOperation = 'lighter'
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.5)
    glow.addColorStop(0, '#ffffdc')
    glow.addColorStop(0.34, '#ffd744bc')
    glow.addColorStop(1, '#ff9e1100')
    ctx.fillStyle = glow
    ctx.fillRect(-0.5, -0.5, 1, 1)
    for (let i = 0; i < 11; i++)
      stamp(ctx, ray, i % 2 ? '#fff8c8' : '#ffe445', 0, 0, i * 0.571, 1, 0.46 + seeds[i][6] * 0.54)
    ctx.restore()
  }
  function front(ctx, hit, tear, party, w, h, still, real, focus) {
    const project = (_, y, z) => (real ? (focus - y) * 0.921 + z * 0.39 : (focus - y) * 0.971 + z * 0.239)
    if (hit >= 0 && hit < 0.14 && !still && !real) flash(ctx, hit, h)
    if (hit >= 0 && hit < 0.31) {
      for (let i = 0; i < 28; i++) {
        const [a, b, c, d, e, f] = seeds[i]
        const s = (0.042 + 0.122 * b) * (1 - smooth((hit / (0.185 + d * 0.125) - 0.42) / 0.58))
        const x = sign(i) * hit * (1.55 + 6.2 * a)
        const y = 1.68 + hit * (0.28 + c * 7) - 14 * hit * hit
        const z = 0.09 + e * 0.32 + hit * (f * 6 - 2)
        stamp(ctx, chip, bark[i % 4], x, project(h, y, z), a * 5 - hit * 23, s, s)
      }
    }
    if (tear >= 0 && tear < 1.2) {
      if (real && !fibre) fibre = cotton().image
      for (let i = 0; i < 78; i++) {
        const [a, b, c, d, e] = seeds[Math.floor(i / 3)]
        const t = tear * (1.1 - 0.25 * b),
          j = i % 3
        const s = (0.033 + 0.091 * e) * (j ? 0.68 : 1) * (1 - smooth((t - 0.57) / 0.44))
        const x = (a - 0.5) * 5.7 * t + 0.045 * j * sign(i)
        const y = Math.max(0.02, 1.53 + (b * 5.9 + 0.06) * t - 8 * t * t + 0.065 * j)
        if (real) {
          const z = 0.27 + c * t * 3.4 - 0.05 * j
          ctx.drawImage(fibre, x - 0.85 * s, project(h, y, z) - s, s * 1.7, s * 2)
          continue
        }
        stamp(
          ctx,
          tuft,
          j ? '#fffdf9' : '#f0e0d4',
          x,
          project(h, y, 0.27 + c * t * 3.4 - 0.05 * j),
          t * d * 14,
          s,
          s * (1 + 0.48 * d),
        )
      }
    }
    if (party >= 0 && !still) {
      for (let i = 0; i < seeds.length; i++) {
        const [a, b, c, d, e, f] = seeds[i]
        const t = party - 0.15 * c - (i % 3) * 0.54
        if (t <= 0 || t >= 1.5) continue
        const x = sign(i) * (0.46 - (0.036 + a * 0.31) * t) * w + 0.14 * sin(t * 7 + d * 6)
        const y = 0.5 + h * ((1.42 + 0.9 * b) * t - 1.37 * t * t)
        const s = smooth(t * 11) * (1 - smooth((t - 1.05) / 0.45)) * (0.68 + f)
        stamp(
          ctx,
          strip,
          paper[i % 6],
          x,
          project(h, y, 2.5 + c),
          t * (11 * e - 5),
          s * cos(d + t * 3),
          s * cos(t * 8),
        )
      }
    }
  }
  return { back, front }
}
