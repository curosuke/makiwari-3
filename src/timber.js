import * as T from 'three'
import { clamp, smooth } from './game.mjs'
const { sin, cos, PI } = Math
const tau = 2 * PI
export function rng(s) {
  return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
}
export function paint(w, h, build) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  build(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
const mat = (map) => new T.MeshLambertMaterial({ map })
function grain(c, rand, w, h, count) {
  for (let i = 0; i < count; i++) {
    c.fillStyle = i % 2 ? '#fff0ba18' : '#5020160e'
    c.fillRect(rand() * w, rand() * h, rand() * 3, rand() * 3)
  }
}
function bark(large) {
  const r = rng(large ? 581 : 714)
  return mat(
    paint(1024, 512, (c, w, h) => {
      const palette = large
        ? ['#89401e', '#9c4d24', '#a1562a', '#914522', '#aa5526']
        : ['#b65e28', '#c97936', '#c87033', '#ac5624']
      c.fillStyle = large ? '#57280f' : '#733519'
      c.fillRect(0, 0, w, h)
      const n = large ? 19 : 12
      const f = (i, y) =>
        (w * i) / n +
        sin((i * tau * 3) / n + y * 0.014) * 3 +
        sin((5 * i * tau) / n + 2 + y * 0.007) * 6 +
        cos((7 * i * tau) / n) * 6
      function patch(i, left, right, start, end, col, curve = 0) {
        c.beginPath()
        for (let j = 0; j <= 34; j++) {
          const t = j / 34,
            y = start + t * (end - start),
            l = f(i, y),
            d = f(i + 1, y) - l
          c.lineTo(l + d * (left + curve * sin(PI * t)), y)
        }
        for (let j = 34; j >= 0; j--) {
          const t = j / 34,
            y = start + t * (end - start),
            l = f(i, y),
            d = f(i + 1, y) - l
          c.lineTo(l + d * (right - 0.006 + curve * sin(PI * t)), y)
        }
        c.closePath()
        c.fillStyle = col
        c.fill()
      }
      for (let i = -1; i <= n; i++) {
        patch(i, 0.032, 0.98, 0, h, palette[Math.floor(r() * palette.length)])
        patch(i, 0.05, 0.16, 0, h, '#ffbe5e42', 0.03)
        patch(i, 0.81, 0.985, 0, h, '#44190e44', 0.02)
        for (let j = 0; j < 13; j++) {
          const lo = 0.11 + r() * 0.7,
            y = (r() - 0.22) * h
          patch(
            i,
            lo,
            lo + 0.026 + r() * 0.06,
            y,
            y + 22 + r() * 175,
            r() < 0.5 ? '#4b180d33' : '#ffcb6d30',
            r() * 0.06,
          )
        }
        for (let k = 0; k < 2; k++) {
          const y = k ? h : 0,
            d = (r() * 0.34 + 0.05) * h * (k ? -1 : 1),
            x = f(i, y) + (w / n) * (0.29 + r() * 0.4)
          c.beginPath()
          c.moveTo(x - 4, y)
          c.lineTo(x + 2, y + d * 0.32)
          c.lineTo(x - 3, y + d * 0.55)
          c.lineTo(x + 3, y + d)
          c.lineTo(x + 1, y + d * 0.56)
          c.lineTo(x + 6, y + d * 0.31)
          c.lineTo(x + 4, y)
          c.fillStyle = '#43180687'
          c.fill()
        }
      }
      for (const i of large ? [2.4, 5.4, 12.4, 17.6] : [1.23, 7.6, 10.7]) {
        c.save()
        c.translate((w * i) / n, (0.17 + r() * 0.58) * h)
        c.rotate(r() * 0.28 - 0.14)
        ;['#6a2b1877', '#e0893a', '#7a371a', '#b4612d', '#5c250b'].forEach((col, j) => {
          c.beginPath()
          c.ellipse(0, 0, 22 - j * 4, (large ? 58 : 38) * (1 - j * 0.21), 0, 0, tau)
          c.fillStyle = col
          c.fill()
        })
        c.restore()
      }
      const grad = c.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, '#ffb74342')
      grad.addColorStop(0.27, '#ffb74305')
      grad.addColorStop(0.63, '#33070309')
      grad.addColorStop(1, large ? '#320d0b99' : '#4b12095c')
      c.fillStyle = grad
      c.fillRect(0, 0, w, h)
      grain(c, r, w, h, 25000)
    }),
  )
}
function endGrain(big) {
  return mat(
    paint(512, 512, (c, w, h) => {
      const r = rng(351)
      c.fillStyle = big ? '#ebb060' : '#ffdb85'
      c.fillRect(0, 0, w, h)
      c.save()
      c.translate(246, 267)
      c.rotate(0.35)
      for (let i = 0; i < 8; i++) {
        const rad = 16 + i * 30
        c.beginPath()
        for (let j = 0; j <= 160; j++) {
          const a = (tau * j) / 160,
            s = rad * (1 + 0.025 * sin(3 * a + i * 0.15) + 0.012 * sin(8 * a + i * 0.3) + 0.008 * cos(13 * a))
          c.lineTo(cos(a) * s, sin(a) * s * 1.02)
        }
        c.lineWidth = 7
        c.strokeStyle = '#ad582688'
        c.stroke()
        c.lineWidth = 2
        c.strokeStyle = '#ffde955e'
        c.stroke()
      }
      c.restore()
      c.translate(256, 256)
      for (let i = 0; i < 6; i++) {
        c.rotate(0.4 + r())
        c.beginPath()
        const d = 155 + r() * 75
        c.moveTo(258, -6)
        c.lineTo(220, -2)
        c.lineTo(205, 3)
        c.lineTo(d, -1)
        c.lineTo(204, 9)
        c.lineTo(220, 4)
        c.lineTo(258, 6)
        c.fillStyle = '#783820b5'
        c.fill()
      }
      c.resetTransform()
      grain(c, r, w, h, 11000)
    }),
  )
}
let materials
function collection() {
  if (!materials)
    materials = {
      old: bark(true),
      new: bark(false),
      top: endGrain(true),
      honey: endGrain(false),
      split: mat(
        paint(256, 512, (c, w, h) => {
          const r = rng(258)
          c.fillStyle = '#ffd589'
          c.fillRect(0, 0, w, h)
          for (let i = 0; i < 110; i++) {
            c.fillStyle = i % 2 ? '#c16c3444' : '#fff4ba88'
            c.fillRect(r() * w, r() * h - h * 0.5, 1 + r() * 6, r() * h)
          }
        }),
      ),
    }
  return materials
}
function shape(positions, uv, index, material) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return new T.Mesh(geo, material)
}
// 断面の輪郭を樹皮と表裏で共有する。半割り材の左右も同じ曲線を使い合わせ目を消す。
function wood(R, H, side = 0, finish) {
  const big = side === 0,
    n = finish ? (big ? 258 : 92) : big ? 114 : 36,
    group = new T.Group()
  const m = finish || collection()
  const p = [],
    uv = [],
    ix = []
  const rows = big
    ? [
        [0, 1.14],
        [0.045, 1.18],
        [0.24, 1.07],
        [0.69, 0.994],
        [0.94, 1],
        [0.985, 0.976],
        [1, 0.894],
      ]
    : [
        [0, 0.949],
        [0.026, 0.997],
        [0.6, 0.978],
        [0.961, 1],
        [0.993, 0.971],
        [1, 0.888],
      ]
  function at(i, j) {
    const a = PI * ((side < 0 ? 1 : 0) + (i / n) * (big ? 2 : 1))
    const [h, span] = rows[j]
    const ridges = big
      ? 0.028 * sin(9 * a) + 0.021 * cos(19 * a) + 0.052 * cos(5 * a + 0.3)
      : 0.019 * sin(5 * a) + 0.009 * cos(12 * a)
    const roots = big ? (1 - h) ** 5 * 0.24 * Math.max(0, sin(6 * a + 0.81)) ** 4 : 0
    const jag = finish
      ? 0.013 * sin(61 * a + 1.7 * h) + 0.01 * cos(42 * a - h * 0.7) + 0.006 * sin(91 * a + h)
      : 0
    const rad = R * (span + ridges + roots + jag)
    return [sin(a) * rad, h * H, cos(a) * rad]
  }
  const last = rows.length - 1
  for (let j = 0; j <= last; j++)
    for (let i = 0; i <= n; i++) {
      const k = p.length / 3
      p.push(...at(i, j))
      uv.push((i / n + (side < 0 ? 1 : 0)) / (big ? 1 : 2), rows[j][0])
      if (j < last && i < n) ix.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1)
    }
  const mesh = shape(p, uv, ix, big ? m.old : m.new)
  group.add(mesh)
  // キャップは平面のままにし、年輪が上を向くようにする。
  for (const j of [last, 0]) {
    const q = [0, j ? H : 0, 0],
      u = [0.5, 0.5],
      ind = []
    for (let i = 0; i <= n; i++) {
      const [x, y, z] = at(i, j)
      q.push(x, y, z)
      u.push(0.5 + x / (2 * R), 0.5 + z / (2 * R))
      if (i < n) ind.push(...(j ? [0, i + 1, i + 2] : [0, i + 2, i + 1]))
    }
    group.add(shape(q, u, ind, big ? m.top : m.honey))
  }
  if (!big) {
    const q = [],
      u = [],
      ind = []
    for (let j = 0; j <= last; j++) {
      q.push(...at(0, j), ...at(n, j))
      u.push(0, rows[j][0], 1, rows[j][0])
      const k = 2 * j
      if (j < last) ind.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
    group.add(shape(q, u, ind, m.split))
  }
  return group
}
export function stump(finish) {
  return wood(0.79, 0.82, 0, finish)
}
export function log(fork, finish) {
  const pair = new T.Group()
  const halves = [-1, 1].map((d) => {
    const part = wood(0.378, 1, d, finish)
    if (fork) {
      const twig = new T.Mesh(new T.CylinderGeometry(0.1, 0.145, 0.45, 12), [
        (finish || collection()).new,
        (finish || collection()).honey,
        (finish || collection()).new,
      ])
      twig.position.set(0.425 * d, 0.75, 0)
      twig.rotation.z = -0.76 * d
      part.add(twig)
    }
    pair.add(part)
    return part
  })
  pair.userData.animate = (t) => {
    const v = clamp(t / 0.31)
    for (let i = 0; i < 2; i++) {
      const d = 2 * i - 1,
        h = halves[i]
      h.visible = t < 0.253
      h.position.set(d * (2.9 * v * v + 0.76 * v), 0.33 * sin(v * PI) - v * v * 1.06, (i ? 0.94 : 1.3) * v)
      h.rotation.set(v * 0.7, -d * 1.03 * v, -d * (v * 2.9))
      h.scale.setScalar(1 - smooth((v - 0.63) / 0.37))
    }
  }
  return pair
}
let shadowMap
export function shadow(x, y, z, w, d, opacity) {
  if (!shadowMap)
    shadowMap = paint(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (const [p, a] of [
        [0, 1],
        [0.4, 0.87],
        [0.69, 0.52],
        [0.86, 0.16],
        [1, 0],
      ])
        grad.addColorStop(p, 'rgba(255,255,255,' + a + ')')
      c.fillStyle = grad
      c.fillRect(0, 0, 128, 128)
    })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({
      map: shadowMap,
      color: 0x46160f,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  )
  mesh.rotation.x = -PI / 2
  mesh.position.set(x, y, z)
  mesh.scale.set(w, d, 1)
  return mesh
}
