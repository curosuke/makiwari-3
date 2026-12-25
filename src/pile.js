import * as T from 'three'
import { paint, rng, shadow } from './timber.js'
import { clamp, smooth } from './game.mjs'

const { PI, sin, cos, sqrt } = Math

// 樹皮・木口・割り面を1枚にまとめ、左右の薪をまとめて描画する。
export function texture() {
  const random = rng(5348)
  return paint(512, 512, (c) => {
    c.fillStyle = '#582719'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 9; i++) {
      const x = i * 28
      c.fillStyle = ['#8c4322', '#aa572c', '#9e4d20', '#bc692e'][i % 4]
      c.fillRect(x, 0, 26, 512)
      c.fillStyle = '#f4ac5f80'
      c.fillRect(x + 2, 0, 3, 512)
      for (let j = 0; j < 12; j++) {
        c.fillStyle = j % 2 ? '#5b230b77' : '#ffbc604f'
        c.fillRect(x + random() * 22, random() * 512, random() * 4 + 1, 14 + random() * 163)
      }
    }
    c.fillStyle = '#ffd589'
    c.fillRect(256, 256, 256, 256)
    for (let i = 0; i < 90; i++) {
      c.fillStyle = i % 2 ? '#c16c3444' : '#fff4ba88'
      c.fillRect(258 + random() * 254, 210 + random() * 272, 1 + random() * 5, 30 + random() * 170)
    }
    c.fillStyle = '#ffc374'
    c.fillRect(256, 0, 256, 256)
    c.save()
    c.translate(378, 123)
    for (let j = 0; j < 5; j++) {
      const d = 13 + j * 24
      c.beginPath()
      for (let i = 0; i <= 72; i++) {
        const a = (PI * i) / 36,
          r = d * (1 + 0.042 * sin(3 * a + j * 0.16) + 0.025 * sin(7 * a))
        c.lineTo(cos(a) * r, sin(a) * r)
      }
      c.strokeStyle = '#b6692cc9'
      c.lineWidth = 6
      c.stroke()
      c.strokeStyle = '#ffe396a9'
      c.lineWidth = 2
      c.stroke()
    }
    for (const a of [0.36, 1.78, 2.5]) {
      c.save()
      c.rotate(a)
      c.beginPath()
      c.moveTo(124, -4)
      c.lineTo(107, -2)
      c.lineTo(93, 4)
      c.lineTo(71, 2)
      c.lineTo(94, 8)
      c.lineTo(112, 4)
      c.lineTo(124, 5)
      c.fillStyle = '#743414cd'
      c.fill()
      c.restore()
    }
    c.restore()
  })
}

// +Z が手前の木口。長さと半径を別々に変えられる半円柱。
export function billet() {
  const p = [],
    uv = [],
    idx = [],
    colors = []
  const count = 14
  const vertex = (x, y, z, u, v, shade) => {
    p.push(x, y, z)
    uv.push(u, 1 - v)
    colors.push(shade, shade, shade)
    return p.length / 3 - 1
  }
  const xy = (i, r) => {
    const a = (PI * i) / count
    const radius = r * (1 + 0.025 * sin(5 * a) + 0.018 * sin(9 * a))
    return [cos(a) * radius, -sin(a) * radius]
  }
  const sections = [
    [-0.5, 0.96, 0.73],
    [-0.41, 1, 0.86],
    [0.423, 0.995, 1],
    [0.477, 0.966, 0.83],
    [0.5, 0.838, 0.78],
  ]
  for (let j = 0; j < sections.length; j++) {
    const [z, r, shade] = sections[j]
    for (let i = 0; i <= count; i++) {
      const [x, y] = xy(i, r)
      const k = vertex(x, y, z, 0.012 + (i / count) * 0.461, 0.5 - 0.94 * z, shade * (0.58 - 0.53 * y))
      const b = k - count - 1
      if (i && j) idx.push(b - 1, k - 1, b, b, k - 1, k)
    }
  }
  for (const [z, r] of [sections[0], sections[sections.length - 1]]) {
    const front = z > 0,
      mid = vertex(0, 0, z, 0.75, 0.25, 0.78)
    for (let i = 0; i <= count; i++) {
      const [x, y] = xy(i, r)
      const k = vertex(x, y, z, 0.75 + (0.228 * x) / r, 0.25 - (0.228 * y) / r, 0.61 - 0.53 * y)
      if (i) front ? idx.push(mid, k, k - 1) : idx.push(mid, k - 1, k)
    }
  }
  for (let j = 0; j < sections.length; j++) {
    const [z, r] = sections[j]
    const k = vertex(-r, 0, z, 0.52, 0.75 - 0.464 * z, 1)
    vertex(r, 0, z, 0.978, 0.75 - 0.464 * z, 1)
    if (j) idx.push(k - 2, k, k - 1, k - 1, k, k + 1)
  }
  const geo = new T.BufferGeometry()
  for (const [name, data, n] of [
    ['position', p, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, n))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

// 奥の8段から、手前の7・6・5段へ。36 + 28 + 21 + 15 = 100。
// 下の2本が入った場所だけを次段の候補にする。
// 写実版は10段と9段の2列（55 + 45）。木口が揃いすぎないよう奥行きと傾きを散らす。
export function slots(seed, real = false) {
  const r = rng(seed),
    result = []
  for (let layer = 0; layer < (real ? 2 : 4); layer++) {
    const n = (real ? 10 : 8) - layer,
      order = []
    for (let y = 0; y < n; y++)
      for (let j = 0; j < n - y; j++) {
        const x = 2 * j - (n - y - 1)
        order.push({ x, y, key: Math.abs(x) + y + 0.04 * y + 0.018 * r() })
      }
    order.sort((a, b) => a.key - b.key)
    for (const { x, y } of order) {
      result.push({
        x: x + (real ? 0.19 : 0.091) * (r() - 0.5),
        y: y * (real ? 0.915 : 0.99),
        layer,
        depth: (real ? 0.116 : 0.095) * (r() - 0.5),
        yaw: (real ? 0.135 : 0.058) * (r() - 0.5),
        roll: PI + (r() - 0.5) * (real ? 0.58 : 0.177),
        radius: real ? 0.906 + 0.166 * r() : 0.954 + 0.09 * r(),
        length: real ? 0.91 + 0.16 * r() : 0.946 + 0.08 * r(),
        tint: real
          ? new T.Color().setHSL(0.071 + r() * 0.032, 0.11 + 0.16 * r(), 0.58 + r() * 0.416)
          : new T.Color().setHSL(0.085 + r() * 0.05, 0.2 + r() * 0.17, 0.68 + r() * 0.294),
      })
    }
  }
  return result
}

// timber.js の飛散用メッシュが消える瞬間、その半割り材の中心・軸・半径を引き継ぐ。
const handoffAt = 0.253
function handoff(side) {
  const t = handoffAt / 0.31
  const length = 1 - smooth((t - 0.63) / 0.37)
  const turn = new T.Quaternion().setFromEuler(new T.Euler(t * 0.7, -side * 1.03 * t, -side * 2.9 * t))
  const center = new T.Vector3(
    side * (2.9 * t * t + 0.76 * t),
    0.82 + 0.33 * sin(PI * t) - 1.06 * t * t,
    (side > 0 ? 0.94 : 1.3) * t,
  )
  center.add(new T.Vector3(0, length * 0.5, 0).applyQuaternion(turn))
  const basis = new T.Matrix4().makeBasis(
    new T.Vector3(0, 0, -side),
    new T.Vector3(-side, 0, 0),
    new T.Vector3(0, 1, 0),
  )
  turn.multiply(new T.Quaternion().setFromRotationMatrix(basis))
  return { center, turn, length, radius: length * 0.378 }
}

export default function createPile(world, pileMap) {
  const wood = new T.InstancedMesh(
    billet(),
    new T.MeshLambertMaterial({ map: pileMap || texture(), vertexColors: true }),
    200,
  )
  wood.frustumCulled = false
  wood.instanceMatrix.setUsage(T.DynamicDrawUsage)
  wood.count = 0
  world.add(wood)
  const piles = [-1, 1].map((side) => {
    const stack = slots(side < 0 ? 5293 : 278, !!pileMap)
    const shade = shadow(0, 0.001, 0, 1, 1, 0.72)
    shade.visible = false
    world.add(shade)
    for (let i = 0; i < stack.length; i++) wood.setColorAt(2 * i + (side > 0 ? 1 : 0), stack[i].tint)
    return { side, stack, shade, start: handoff(side) }
  })
  const dummy = new T.Object3D()
  const tint = new T.Color()
  let lastCount = -1,
    lastWidth = 0,
    lastHeight = 0,
    lastArrival = -1,
    lastSlide = -1
  return (score, flight, width, height, slide = 0) => {
    const count = score > 0 ? 1 + ((score - 1) % 100) : 0
    const fraction = clamp((flight - handoffAt) / (0.309 - handoffAt))
    const arrival = flight < 0 ? 1 : flight < handoffAt ? -1 : fraction * 0.54 + smooth(fraction) * 0.46
    if (
      count === lastCount &&
      width === lastWidth &&
      height === lastHeight &&
      arrival === lastArrival &&
      slide === lastSlide
    )
      return
    lastCount = count
    lastWidth = width
    lastHeight = height
    lastArrival = arrival
    lastSlide = slide
    wood.count = 2 * Math.max(0, count - (arrival < 0 ? 1 : 0))
    const open = smooth((width - 8.25) / 1.7)
    const scale = pileMap ? 0.4 + 0.26 * smooth((width - 3.6) / 2) : 0.62 + 0.38 * open
    const x = Math.min(3.93, width * 0.5 - (pileMap ? 1.14 : 0.99) * scale) + slide * (width / 2 + 1.6)
    const z = pileMap ? -0.16 : 1 + (1 - open) * (2.43 + clamp((height - 6.05) / 4) * 0.45)
    const shown = Math.max(0, count - 1 + Math.max(arrival, 0))
    const radius = Math.max(0.106, Math.min(0.19, 0.84 / (sqrt(shown * 2) + 1.66)))
    const length = (pileMap ? 0.27 : 0.41) + radius * 2.05
    for (const { side, stack, shade, start } of piles) {
      shade.visible = wood.count > 0
      if (!shade.visible) continue
      const yaw = -side * (pileMap ? 0.27 : 0.147)
      let edgeL = 0,
        edgeR = 0,
        depth = 0
      for (let i = 0; i < wood.count / 2; i++) {
        const item = stack[i]
        const v = i === count - 1 ? arrival : 1
        const drop = 1 - v
        const dx = (item.x * radius + item.layer * side * 0.028) * scale
        const dz = (item.layer * length + item.depth) * scale
        const px = dx * cos(yaw) + dz * sin(yaw)
        const py = item.y * radius * scale
        const pz = dz * cos(yaw) - dx * sin(yaw)
        edgeL = Math.min(edgeL, px * v - radius * scale)
        edgeR = Math.max(edgeR, px * v + radius * scale)
        depth = Math.max(depth, pz * v)
        dummy.position.set(side * x + px, py, z + pz)
        dummy.rotation.set(0, yaw + item.yaw, item.roll, 'YXZ')
        if (drop > 0) {
          dummy.position.lerp(start.center, drop)
          dummy.position.y += 0.085 * sin(v * PI)
          dummy.quaternion.slerp(start.turn, drop)
        }
        const r = scale * radius * item.radius * v + start.radius * drop
        dummy.scale.set(r, r, scale * length * item.length * v + start.length * drop)
        dummy.updateMatrix()
        const index = 2 * i + (side > 0 ? 1 : 0)
        wood.setMatrixAt(index, dummy.matrix)
        wood.setColorAt(index, drop > 0 ? tint.set(0xffffff).lerp(item.tint, v) : item.tint)
      }
      shade.position.set(side * x + (edgeL + edgeR) * 0.5, 0.001, z + depth * 0.5)
      shade.scale.set((edgeR - edgeL) * 0.74 + 0.084 * scale, (depth + length * scale) * 0.795, 1)
      if (pileMap) {
        shade.scale.x *= 1.12
        shade.scale.y *= 1.3
      }
      shade.material.opacity = (pileMap ? 0.98 : 0.83) * clamp(shown)
    }
    wood.instanceMatrix.needsUpdate = true
    wood.instanceColor.needsUpdate = true
  }
}
