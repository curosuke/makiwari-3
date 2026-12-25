import * as T from 'three'
import { paint, rng } from './timber.js'
import { clamp, smooth } from './game.mjs'

const { sin, cos, PI } = Math
const tau = 2 * PI
const V = (x, y, z) => new T.Vector3(x, y, z)
const cloth = 0,
  bark = 1,
  rings = 2,
  plain = 3,
  wool = 4
let atlas

// 布地、縦の木目、木口、糸・ボタンの無地を一枚にまとめる。
function swatches() {
  if (atlas) return atlas
  atlas = paint(1024, 1024, (c) => {
    const random = rng(1097)
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 1024, 1024)
    c.fillStyle = '#eedfd4'
    c.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y += 6)
      for (let x = 0; x < 512; x += 6) {
        const shift = y % 12 ? 3 : 0
        c.fillStyle = '#5a3f3533'
        c.fillRect(x + shift, y, 3, 5)
        c.fillStyle = '#fff9ebcc'
        c.fillRect(x + shift, y, 2, 4)
      }
    for (let i = 0; i < 21300; i++) {
      c.fillStyle = i % 2 ? '#fff9ea94' : '#28100731'
      c.fillRect(random() * 508, random() * 508, 1 + random() * 2, 1 + random() * 3)
    }
    c.save()
    c.translate(512, 0)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    c.fillStyle = '#faa950'
    c.fillRect(0, 0, 512, 512)
    const knots = [
      [275, 53, 24, 45],
      [104, 282, 17, 32],
      [393, 404, 16, 36],
      [197, 207, 12, 28],
    ]
    // 節のまわりを回り込むように繊維の向きを変える。
    for (let x = -20; x < 538; x += 3 + random() * 8) {
      c.beginPath()
      for (let y = -4; y < 520; y += 6) {
        let dx =
          x + sin(0.023 * y + x * 0.042) * 5 + sin(0.01 * y - x * 0.045) * 4 + sin(0.04 * y - x * 0.076) * 2
        for (const [kx, ky, w, h] of knots) {
          dx +=
            Math.sign(dx - kx) *
            1.05 *
            w *
            Math.exp(-((dx - kx) ** 2 / (w * 1.9) ** 2 + (y - ky) ** 2 / (h * 1.06) ** 2))
        }
        c.lineTo(dx, y)
      }
      c.strokeStyle = random() > 0.37 ? '#8b371684' : '#ffdf877d'
      c.lineWidth = 1 + random() * 4
      c.stroke()
    }
    for (const [x, y, w, h] of knots) {
      for (let i = 0; i < 5; i++) {
        c.beginPath()
        c.ellipse(x, y, w * (1 - i * 0.19), h * (1 - i * 0.19), 0.12, 0, tau)
        c.fillStyle = ['#8f3618', '#fdb458', '#ad4d20', '#e88937', '#6c3018'][i]
        c.fill()
      }
    }
    c.restore()
    c.save()
    c.translate(245, 773)
    c.fillStyle = '#ffdc91'
    c.fillRect(-245, -261, 512, 512)
    for (let i = 0; i < 6; i++) {
      c.beginPath()
      for (let j = 0; j <= 120; j++) {
        const a = (tau * j) / 120,
          r = (22 + i * 41) * (1 + 0.036 * sin(a * 3 + i * 0.33) + 0.027 * cos(a * 6))
        c.lineTo(r * cos(a), r * sin(a))
      }
      c.lineWidth = 10
      c.strokeStyle = '#b6622799'
      c.stroke()
      c.strokeStyle = '#ffcb6b'
      c.lineWidth = 3
      c.stroke()
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(1.1 + random() * 0.7)
      c.beginPath()
      c.moveTo(100 + random() * 80, 0)
      c.lineTo(237, -7)
      c.lineTo(240, 8)
      c.fillStyle = '#91421d9e'
      c.fill()
    }
    c.restore()
    for (let i = 0; i < 13000; i++) {
      c.fillStyle = i % 2 ? '#60260c1c' : '#ffedb040'
      const x = random() * 506,
        y = random() * 506
      c.fillRect(x + (i % 3 ? 512 : 0), y + (i % 3 ? 0 : 512), random() * 2, random() * 5)
    }
    for (let i = 0; i < 23000; i++) {
      c.fillStyle = i % 2 ? '#987c632d' : '#d9d0c03d'
      c.fillRect(515 + random() * 492, 515 + random() * 491, 1 + random() * 2, 1 + random() * 6)
    }
  })
  return atlas
}

// 半身ごとに頂点を結合。中心をまたぐ形状は x=0 に沿って二分し、木口・中綿で塞ぐ。
function half(wood, d, material) {
  const group = new T.Group()
  const body = new T.Group()
  group.add(body)
  body.position.y = -0.54
  const stuffing = new T.Group()
  body.add(stuffing)
  const surface = wood ? bark : cloth
  const pale = wood ? rings : cloth
  const base = wood ? 0xffecce : 0xc77943
  const tan = wood ? 0xfff5da : 0xffdb99
  const cocoa = wood ? 0x985628 : 0x6b351f
  const ink = wood ? 0x8d4418 : 0x432127
  const fabric = wood ? 0xc39572 : 0xff3224
  const solid = [],
    soft = []
  function add(g, swatch, color, x, y, z, w = 1, h = 1, l = 1, rx = 0, ry = 0, rz = 0, target = solid) {
    const uv = g.getAttribute('uv'),
      p = g.getAttribute('position')
    if (swatch === rings) {
      for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + 0.488 * p.getX(i), 0.5 + 0.488 * p.getY(i))
    }
    g.scale(w, h, l)
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')))
    g.translate(x, y, z)
    const offsetX = swatch === wool ? 0.5 : (swatch % 2) * 0.5,
      offsetY = swatch > 1 ? 0 : 0.5
    for (let i = 0; i < p.count; i++) {
      let u = 0.5,
        v = 0.5
      if (swatch === rings) {
        u = uv.getX(i)
        v = uv.getY(i)
      } else if (swatch === wool) {
        u = 0.5 + p.getZ(i)
        v = (p.getY(i) + 0.014) * 0.86
      } else if (swatch !== plain) {
        u = 0.5 + p.getX(i) * 0.984
        v = (p.getY(i) + 0.014) * 0.865
      } else {
        u = 0.994
        v = 0.006
      }
      uv.setXY(i, offsetX + 0.006 + 0.488 * clamp(u), offsetY + 0.006 + 0.488 * clamp(v))
    }
    target.push({ g, tint: new T.Color(color) })
  }
  function oval(map, col, x, y, z, w, h, l, rx = 0, ry = 0, rz = 0, n = 14, target = solid) {
    add(
      new T.SphereGeometry(1, n, Math.max(6, Math.floor(n * 0.64))),
      map,
      col,
      x,
      y,
      z,
      w,
      h,
      l,
      rx,
      ry,
      rz,
      target,
    )
  }
  let depth = 0
  function split(map, col, y, z, w, h, l, n = 24) {
    const rows = n / 2
    const g = new T.SphereGeometry(1, n / 2, rows, (d * PI) / 2, PI)
    add(g, map, col, 0, y, z, w, h, l)
    const cap = new T.CircleGeometry(1, 2 * rows, -PI / 2)
    add(
      cap,
      wood ? rings : wool,
      wood ? 0xffedbe : 0xfff9e5,
      -d * (depth += 0.00023),
      y,
      z,
      l,
      h,
      1,
      0,
      (-d * PI) / 2,
    )
  }
  function thread(color, r, points, segments = 9, target = solid) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => V(d * x, y, z)))
    const g = new T.TubeGeometry(path, segments, r, 6)
    add(g, plain, color, 0, 0, 0, 1, 1, 1, 0, 0, 0, target)
  }
  // 耳・頭・丸いマズル。両方の素材で同一の輪郭を使う。
  oval(surface, wood ? 0xeabd91 : 0xb86e35, d * 0.284, 0.982, -0.027, 0.144, 0.145, 0.099, 0, d * 0.18, 0, 20)
  oval(pale, tan, d * 0.287, 0.984, 0.037, 0.095, 0.096, 0.041, 0, d * 0.18, 0, 20)
  split(surface, base, 0.759, 0.008, 0.378, 0.315, 0.309, 36)
  split(pale, tan, 0.695, 0.294, 0.156, 0.106, 0.083, 26)
  split(plain, ink, 0.731, 0.365, 0.066, 0.044, 0.029, 20)
  thread(ink, 0.008, [
    [0, 0.705, 0.376],
    [0.006, 0.667, 0.376],
    [0.049, 0.654, 0.364],
    [0.079, 0.676, 0.359],
  ])
  if (!wood && d === 1) {
    oval(plain, 0xffc48d, -0.018, 0.752, 0.388, 0.017, 0.006, 0.006, 0, 0, 0.18, 8)
    thread(
      0x8c4329,
      0.004,
      Array.from({ length: 10 }, (_, i) => {
        const a = 0.157 + i * 0.156
        return [0, 0.759 + 0.315 * sin(a), 0.008 + 0.31 * cos(a)]
      }),
    )
    for (let i = 0; i < 9; i++) {
      const a = 0.215 + i * 0.148
      oval(
        plain,
        0xffdd9c,
        0,
        0.759 + 0.316 * sin(a),
        0.008 + 0.311 * cos(a),
        0.019,
        0.004,
        0.004,
        -a,
        0,
        0.15,
        8,
      )
    }
  }
  // 布は光沢のある糸留めボタン、木彫りは節を残した彫り込み。
  const eyeX = d * 0.168
  if (wood) {
    oval(plain, 0xa15321, eyeX, 0.823, 0.278, 0.051, 0.053, 0.014, -0.16, d * 0.405, 0, 14)
    oval(rings, 0xe6aa73, eyeX, 0.826, 0.285, 0.036, 0.036, 0.013, -0.16, d * 0.405, 0, 14)
  } else {
    oval(plain, 0x351c1a, eyeX, 0.821, 0.278, 0.056, 0.055, 0.023, -0.13, d * 0.405, 0, 22)
    oval(plain, 0x573124, eyeX, 0.823, 0.291, 0.044, 0.044, 0.017, -0.13, d * 0.405, 0, 18)
    for (const q of [-1, 1]) {
      thread(
        0xffcb83,
        0.005,
        [
          [0.15, 0.82 - q * 0.016, 0.315],
          [0.169, 0.822, 0.308],
          [0.186, 0.82 + q * 0.016, 0.3],
        ],
        4,
      )
    }
    oval(plain, 0xfffaea, eyeX - 0.019, 0.853, 0.303 + 0.007 * d, 0.011, 0.011, 0.005, 0, 0, 0, 8)
  }
  // 座った姿勢。手足の先は布ではフェルト、木では年輪の出る木口。
  split(surface, base, 0.289, -0.03, 0.293, 0.291, 0.237, 28)
  split(pale, tan, 0.268, 0.138, 0.202, 0.185, 0.082, 24)
  oval(
    surface,
    wood ? 0xe3bc8f : 0xb86e35,
    d * 0.331,
    0.318,
    0.008,
    0.126,
    0.215,
    0.125,
    -0.28,
    0,
    d * 0.318,
    18,
  )
  oval(surface, base, d * 0.233, 0.148, 0.169, 0.156, 0.145, 0.182, -0.19, d * 0.184, 0, 20)
  oval(pale, tan, d * 0.241, 0.157, 0.334, 0.111, 0.112, 0.041, -0.188, d * 0.131, 0, 20)
  if (!wood) {
    for (const a of [-0.744, 0, 0.744]) {
      oval(
        cloth,
        cocoa,
        d * (0.241 + 0.067 * sin(a)),
        0.148 + 0.067 * cos(a),
        0.362 - 0.009 * sin(a),
        0.017,
        0.023,
        0.013,
        -0.22,
        d * 0.18,
        -d * a * 0.51,
        12,
      )
    }
    oval(cloth, cocoa, d * 0.24, 0.128, 0.377, 0.044, 0.034, 0.011, -0.22, d * 0.18, 0, 12)
  }
  // 結び目に向かってすぼめたリボン。
  const loop = new T.SphereGeometry(1, 20, 14)
  const p = loop.getAttribute('position')
  for (let j = 0; j < p.count; j++) {
    const u = p.getX(j) * d
    p.setY(j, p.getY(j) * (0.87 + 0.52 * u))
    p.setZ(j, p.getZ(j) * (0.94 + 0.19 * u))
  }
  loop.computeVertexNormals()
  add(loop, surface, fabric, d * 0.102, 0.474, 0.268, 0.107, 0.082, 0.039, 0, 0, d * 0.18)
  oval(surface, fabric, d * 0.097, 0.407, 0.247, 0.05, 0.099, 0.021, -0.234, 0, d * 0.609, 12)
  thread(
    wood ? 0x995429 : 0xbb2020,
    0.009,
    [
      [0.049, 0.469, 0.301],
      [0.086, 0.472, 0.307],
      [0.14, 0.48, 0.302],
    ],
    5,
  )
  split(surface, wood ? 0xffd79e : 0xff6550, 0.474, 0.296, 0.059, 0.058, 0.043, 18)
  if (!wood) {
    // 裂けた縫い目から残る中綿。芯と一緒に断面方向だけふくらませる。
    const random = rng(136 + d * 8)
    for (const [y, z, ry, rz] of [
      [0.758, 0.009, 0.232, 0.225],
      [0.274, -0.028, 0.203, 0.162],
    ]) {
      for (let j = 0; j < 10; j++) {
        const angle = (tau * j) / 10,
          r = 0.048 + random() * 0.039
        oval(
          wool,
          0xfff9eb,
          -d * 0.012,
          y + ry * cos(angle),
          z + rz * sin(angle),
          r * 0.78,
          r,
          r,
          0,
          0,
          0,
          10,
          soft,
        )
      }
      oval(wool, 0xfff9eb, -d * 0.01, y, z, 0.073, ry, rz, 0, 0, 0, 14, soft)
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.377 + i * 0.154,
        z = 0.297 - 0.01 * i
      thread(
        0xffebcc,
        0.004,
        [
          [0, y, z],
          [-0.048, y + 0.014, z + 0.022],
          [-0.089, y - 0.017, z + 0.039],
        ],
        6,
        soft,
      )
    }
  }
  function bake(parts, parent) {
    const pos = [],
      nor = [],
      uv = [],
      rgb = [],
      ix = []
    for (const { g, tint } of parts) {
      const offset = pos.length / 3
      pos.push(...g.attributes.position.array)
      nor.push(...g.attributes.normal.array)
      uv.push(...g.attributes.uv.array)
      for (let i = 0; i < g.attributes.position.count; i++) rgb.push(tint.r, tint.g, tint.b)
      for (const k of g.index.array) ix.push(k + offset)
      g.dispose()
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setIndex(ix)
    const mesh = new T.Mesh(g, material)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
  }
  bake(solid, body)
  if (!wood) bake(soft, stuffing)
  // 実際に転がった向きから最低点を調べ、どちらの半身も地面に接する位置で止める。
  const landing = new T.Euler(-0.218 + 0.143 * d, d * 0.39, -d * (1.49 + 0.14 * d), 'ZXY')
  group.rotation.copy(landing)
  const restingY = -0.82 - new T.Box3().setFromObject(group, true).min.y
  function animate(t) {
    const v = clamp(t / 0.31)
    if (wood) {
      group.visible = t < 0.253
      group.position.set(
        d * (2.9 * v * v + 0.76 * v),
        0.54 + 0.33 * sin(v * PI) - v * v * 1.06,
        (d > 0 ? 0.94 : 1.3) * v,
      )
      group.rotation.set(v * 0.7, d * 1.41 * v, -d * (v * 2.9))
      group.scale.setScalar(1 - smooth((v - 0.63) / 0.37))
      return
    }
    const f = clamp(t / 0.54),
      b = clamp((t - 0.54) / 0.21)
    const u = f + 0.083 * b,
      impact = sin(PI * b) * (1 - b)
    group.position.set(
      d * (1.095 * u + 0.099 * sin(PI * f)),
      0.54 + (restingY - 0.54) * f * f + 2.19 * f * (1 - f) + 0.165 * impact,
      (1.29 + 0.121 * d) * u,
    )
    group.rotation.set(
      landing.x * f + impact * 0.17,
      landing.y * (1 - (1 - f) ** 3),
      landing.z * f + d * impact * 0.24,
      'ZXY',
    )
    stuffing.visible = t > 0
    stuffing.scale.x = Math.max(0.001, smooth(t / 0.07))
  }
  return { group, animate }
}

export function bear(wood = false) {
  const root = new T.Group()
  const material = new T.MeshPhongMaterial({
    map: swatches(),
    vertexColors: true,
    flatShading: wood,
    shininess: wood ? 13 : 8,
    specular: wood ? 0x150f09 : 0x0d0806,
  })
  const pair = [-1, 1].map((d) => half(wood, d, material))
  for (const h of pair) root.add(h.group)
  root.userData.animate = (t) => {
    for (const h of pair) h.animate(t)
  }
  root.userData.animate(-1)
  return root
}
