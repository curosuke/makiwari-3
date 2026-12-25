import * as T from 'three'
import { armory } from './novel-tools.js'
import { smooth } from './game.mjs'
import { rng } from './timber.js'

const { sin, cos, PI } = Math
const vec = () => new T.Vector3()

// 鋼の側面には研ぎ筋、鍛造痕と細かい擦り傷。柄は木の繊維に沿って濃淡を走らせる。
function finish(type) {
  const rand = rng(5819)
  const metal = type === 'steel',
    hide = type === 'guard'
  const canvas = document.createElement('canvas')
  const w = (canvas.width = metal ? 512 : 256),
    h = (canvas.height = metal ? 512 : 1024)
  const c = canvas.getContext('2d')
  const gradient = c.createLinearGradient(0, 0, metal ? 64 : 0, h)
  const stops = metal
    ? [
        [0, '#51504b'],
        [0.035, '#797972'],
        [0.21, '#4f4942'],
        [0.44, '#5a5652'],
        [0.66, '#404244'],
        [0.78, '#525457'],
        [0.84, '#686b70'],
        [0.88, '#94999e'],
        [0.96, '#a9b0bb'],
        [1, '#ecf6ff'],
      ]
    : hide
      ? [
          [0, '#200e08'],
          [0.06, '#77361c'],
          [0.45, '#4d2111'],
          [0.92, '#5c2812'],
          [1, '#241109'],
        ]
      : [
          [0, '#582916'],
          [0.06, '#a55321'],
          [0.27, '#bb7135'],
          [0.6, '#ad5927'],
          [1, '#693018'],
        ]
  for (const [t, color] of stops) gradient.addColorStop(t, color)
  c.fillStyle = gradient
  c.fillRect(0, 0, w, h)
  if (!metal && !hide) {
    for (let i = 0; i < 760; i++) {
      const x = rand() * w,
        y = rand() * h,
        span = rand() * 375 + 16
      c.beginPath()
      for (let j = 0; j <= span; j += 5) {
        const u = (y + j) * 0.014
        c.lineTo(x + sin(0.16 * x + u) * 3.7 + 1.25 * cos(u * 1.7 - x * 0.19) + 0.28 * rand(), y + j)
      }
      c.strokeStyle = rand() > 0.49 ? '#4618084a' : '#ffd77a46'
      c.lineWidth = 0.14 + rand() * 1.1
      c.stroke()
    }
  } else {
    for (let i = 0; i < 1450; i++) {
      const x = w * rand(),
        y = h * rand(),
        r = 1 + rand() * 8
      if (y > 0.84 * h && metal) continue
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, rand() < 0.52 ? '#18100a4d' : '#f9debd2a')
      g.addColorStop(1, '#90725800')
      c.fillStyle = g
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < (metal ? 3200 : 660); i++) {
      const ground = metal && i < 2600
      const x = rand() * w,
        y = ground ? (0.84 + 0.18 * rand()) * h : rand() * h
      const len = rand() ** 4 * 45 + 6,
        angle = ground ? -1.52 + 0.2 * rand() : PI * rand()
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + cos(angle) * len, y + sin(angle) * len)
      c.lineWidth = rand() * 0.98
      c.strokeStyle = rand() < 0.53 ? '#24170d56' : '#fffcf555'
      c.stroke()
    }
    if (metal) {
      for (const [y, color] of [
        [0, '#9e988f'],
        [-2, '#1e1a16'],
      ]) {
        c.strokeStyle = color
        c.lineWidth = 4
        c.beginPath()
        for (const d of [0, 14, 28]) {
          c.moveTo(223, 141 + y + d)
          c.lineTo(256, 109 + y + d)
          c.lineTo(289, 141 + y + d)
        }
        c.moveTo(256, 111 + y)
        c.lineTo(256, 186 + y)
        c.stroke()
      }
    } else {
      for (let y = 28; y < 1024; y += 69) {
        c.fillStyle = '#1d0e07'
        c.fillRect(117, y, 22, 8)
        c.fillStyle = '#cc9352'
        c.fillRect(118, y + 2, 18, 4)
      }
      for (const x of [113, 142]) {
        c.fillStyle = '#1a0d0699'
        c.fillRect(x, 0, 2, h)
      }
    }
  }
  const data = c.getImageData(0, 0, w, h)
  for (let i = 0; i < data.data.length; i += 4) {
    const n = (rand() - 0.5) * (metal ? 45 : 29)
    for (let j = i; j < i + 3; j++) data.data[j] += n
  }
  c.putImageData(data, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: metal ? 0.003 : 0.002,
    metalness: metal ? 0.69 : 0,
    roughness: metal ? 0.53 : hide ? 0.63 : 0.49,
    side: T.DoubleSide,
  })
}

function grid(rows, columns, fn, mat) {
  const pos = [],
    uv = [],
    idx = []
  for (let j = 0; j < rows; j++)
    for (let i = 0; i <= columns; i++) {
      const [x, y, z, u, v] = fn(j, i / columns)
      const n = pos.length / 3
      pos.push(x, y, z)
      uv.push(u, v)
      if (j && i) idx.push(n - columns - 2, n - columns - 1, n, n - columns - 2, n, n - 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return new T.Mesh(geo, mat)
}

export default function createAxe() {
  const root = new T.Group()
  const steel = finish('steel')
  const polish = steel.clone()
  polish.roughness = 0.32
  polish.metalness = 0.78
  const edge = new T.MeshStandardMaterial({
    color: 0xe4e8e9,
    metalness: 0.67,
    roughness: 0.23,
    side: T.DoubleSide,
  })
  const scale = new T.MeshStandardMaterial({
    color: 0x474440,
    metalness: 0.52,
    roughness: 0.62,
    side: T.DoubleSide,
  })
  // 刃の円弧から肩、柄穴、槌面までの断面。刃先の二段研ぎは別の面にする。
  const sections = [
    [0, 0.001, -0.27, 0.267, 0.045],
    [0.007, 0.004, -0.269, 0.265, 0.045],
    [0.091, 0.025, -0.249, 0.233, 0.037],
    [0.116, 0.032, -0.244, 0.225, 0.034],
    [0.178, 0.046, -0.234, 0.19, 0.024],
    [0.278, 0.061, -0.218, 0.136, 0.008],
    [0.367, 0.086, -0.205, 0.121, 0],
    [0.437, 0.105, -0.19, 0.134, 0],
    [0.478, 0.119, -0.186, 0.157, 0],
    [0.52, 0.127, -0.184, 0.167, 0],
    [0.61, 0.128, -0.18, 0.159, 0],
    [0.663, 0.116, -0.18, 0.141, 0],
    [0.717, 0.108, -0.18, 0.132, 0],
    [0.743, 0.106, -0.177, 0.13, 0],
    [0.754, 0.096, -0.164, 0.118, 0],
  ]
  for (const d of [-1, 1]) {
    function cheek(j, t) {
      const [y, r, lo, hi, arc] = sections[j]
      const v = t * 2 - 1
      const seam = smooth((Math.abs(v) - 0.82) / 0.18)
      return [d * r * (1 - 0.052 * v * v - 0.085 * seam), y + arc * v * v, lo + (hi - lo) * t, t, y / 0.754]
    }
    for (const [start, end, mat] of [
      [0, 1, edge],
      [1, 3, polish],
      [3, 13, steel],
      [13, 14, polish],
    ])
      root.add(grid(end - start + 1, 28, (j, t) => cheek(j + start, t), mat))
    root.add(
      grid(
        sections.length,
        18,
        (j, t) => {
          const [y, r, lo, hi, arc] = sections[j],
            v = 2 * t - 1
          return [
            v * r * 0.863,
            y + arc,
            d > 0 ? hi + 0.012 * (1 - v ** 4) : lo - 0.012 * (1 - v ** 4),
            t * 0.28,
            y / 0.754,
          ]
        },
        scale,
      ),
    )
  }
  for (const d of [-1, 1]) {
    root.add(
      grid(
        2,
        28,
        (j, t) => {
          const v = t * 2 - 1
          const x = 0.096 * (1 - 0.052 * v * v - 0.085 * smooth((Math.abs(v) - 0.82) / 0.18))
          return [d * x * j, 0.754, -0.164 + 0.282 * t, t, j]
        },
        scale,
      ),
    )
    root.add(
      grid(
        2,
        18,
        (j, t) => [
          (2 * t - 1) * 0.096 * 0.863,
          0.754,
          (d > 0 ? 0.118 : -0.164) + 0.012 * d * j * (1 - (2 * t - 1) ** 4),
          t,
          j,
        ],
        scale,
      ),
    )
  }
  // 木口を通す楕円のヒッコリー柄。首元には革巻きの保護帯。
  function haft(profile, mat) {
    const first = profile[0][0],
      last = profile[profile.length - 1][0]
    root.add(
      grid(
        profile.length,
        40,
        (j, t) => {
          const [z, dx, dy, oy] = profile[j],
            a = 2 * PI * t - 0.35
          return [dx * cos(a), oy + dy * sin(a), z, t, 1 - (z - first) / (last - first)]
        },
        mat,
      ),
    )
  }
  const ash = finish('ash')
  haft(
    [
      [-0.206, 0.0001, 0.0001, 0.569],
      [-0.205, 0.067, 0.093, 0.569],
      [-0.197, 0.078, 0.104, 0.569],
      [0.171, 0.078, 0.106, 0.569],
      [0.223, 0.075, 0.099, 0.56],
      [0.57, 0.065, 0.088, 0.54],
      [0.86, 0.064, 0.084, 0.538],
      [1.33, 0.062, 0.084, 0.547],
      [1.97, 0.066, 0.086, 0.573],
      [2.61, 0.073, 0.094, 0.592],
      [3.5, 0.078, 0.1, 0.59],
      [9.4, 0.08, 0.1, 0.575],
    ],
    ash,
  )
  haft(
    [
      [0.171, 0.078, 0.105, 0.567],
      [0.18, 0.089, 0.115, 0.567],
      [0.194, 0.09, 0.113, 0.565],
      [0.225, 0.087, 0.111, 0.56],
      [0.563, 0.077, 0.101, 0.54],
      [0.606, 0.075, 0.098, 0.54],
      [0.612, 0.064, 0.083, 0.54],
    ],
    finish('guard'),
  )
  const wedge = new T.Mesh(new T.BoxGeometry(0.022, 0.164, 0.016), polish)
  wedge.position.set(0, 0.569, -0.209)
  root.add(wedge)
  const original = new T.Group()
  original.add(...root.children)
  root.add(original)
  const choose = armory(root, original, true)
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true
  })
  const x = vec(),
    y = vec(),
    z = vec(),
    basis = new T.Matrix4()
  function update(t, s, joy, alarm, tool) {
    choose(tool)
    const a = Math.min(1, s / 0.51),
      v = smooth(a),
      b = Math.max(0, (s - 0.51) / 0.49)
    const rest = 1 - v
    // ローカル原点が刃の中央。柄の軸と刃の向きから直交基底を作る。
    const idle = s === 0 ? 0.009 * sin(t * 2.45) : 0
    y.set(rest * 0.81, 0.465 + 0.535 * v, 0.315 * rest + 0.31 * v - 0.145 * b).normalize()
    z.set(0.155 * rest + 0.172 * v, -0.802 * rest, 0.64 * rest + v)
    x.crossVectors(y, z).normalize()
    z.crossVectors(x, y)
    basis.makeBasis(x, y, z)
    root.quaternion.setFromRotationMatrix(basis)
    // 刃先が初めに接触する点の高さは、円弧の勾配と傾きから求める。
    const toe = Math.min(1, Math.max(0, (-z.y * 0.2685) / (0.09 * y.y)))
    const lift = -0.045 * y.y * toe * toe - (0.2685 * toe - 0.0015) * z.y
    root.position.set(
      0.815 * rest,
      2.21 + 0.22 * sin(a * PI) - 0.39 * a - 0.96 * b + idle + lift * v,
      0.36 * rest - 0.115 * v,
    )
  }
  update(0, 0)
  return { root, update }
}
