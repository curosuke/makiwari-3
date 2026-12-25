import * as T from 'three'
import { armory } from './novel-tools.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const V = (x, y, z) => new T.Vector3(x, y, z)
const TAU = Math.PI * 2
const { sin, cos, PI } = Math
const up = V(0, 1, 0)

function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}

// 楕円の輪郭から、袖・帽子・胴・ひげをつなぎ目なく成形する。
function turned(rows, steps, turns, repeats) {
  const p = [],
    uv = [],
    idx = []
  for (let j = 0; j < rows.length; j++) {
    const [y, x, z = x, dx = 0, dz = 0] = rows[j]
    const h = (y - rows[0][0]) / (rows[rows.length - 1][0] - rows[0][0])
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps - 0.5) * TAU
      p.push(dx + x * sin(a), y, dz + z * cos(a))
      uv.push((i / steps) * turns, h * repeats)
      const n = j * (steps + 1) + i
      if (j && i) idx.push(n - steps - 2, n - steps - 1, n, n - steps - 2, n, n - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const ns = geo.getAttribute('normal')
  for (let j = 0; j < rows.length; j++) {
    const i = j * (steps + 1)
    const normal = V()
      .fromBufferAttribute(ns, i)
      .add(V().fromBufferAttribute(ns, i + steps))
      .normalize()
    ns.setXYZ(i, normal.x, normal.y, normal.z)
    ns.setXYZ(i + steps, normal.x, normal.y, normal.z)
  }
  return geo
}

function fabric(pixel) {
  const n = 128,
    data = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [color, v] = pixel(x / n, y / n)
      let k = 4 * (y * n + x)
      for (const shift of [16, 8, 0]) data[k++] = Math.min(255, ((color >> shift) & 255) * v)
      data[k] = 255
    }
  const map = new T.DataTexture(data, n, n)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export default function createWoodsman() {
  const root = group()
  const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })
  const plaid = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    map: fabric((x, y) => {
      const dye = [0xf33b2e, 0xaf2229, 0x641d27][Number(x > 0.5) + Number(y > 0.5)]
      const line = Math.abs(x - 0.73) < 0.024 || Math.abs(y - 0.73) < 0.024
      return [dye, (line ? 0.78 : 1) + 0.042 * cos((x + y) * TAU * 16)]
    }),
  })
  const yarn = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    map: fabric((x, y) => {
      const rows = y * TAU * 4 - Math.abs(x - 0.5) * 6
      return [0xff2928, 0.9 - 0.092 * cos(x * TAU) + 0.045 * sin(rows)]
    }),
  })
  const gold = 0xffb33e,
    leather = 0x633323,
    dark = 0x361e1d
  const hair = 0x633124,
    sh = 0x432320,
    light = 0x803f24
  const skin = 0xffbf86,
    denim = 0x263951

  // 静止するパーツを関節ごとに集約し、細部の数と描画回数を切り離す。
  function bake(node) {
    const dest = new Map()
    node.updateWorldMatrix(true, true)
    const inverse = node.matrixWorld.clone().invert()
    node.traverse((obj) => {
      if (!obj.isMesh) return
      const mat = obj.material
      if (!dest.has(mat)) dest.set(mat, { p: [], uv: [], n: [], c: [], idx: [] })
      const { p, uv, n, c, idx } = dest.get(mat)
      const geo = obj.geometry,
        count = geo.attributes.position.count
      const offset = p.length / 3
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, obj.matrixWorld))
      const tint = new T.Color(obj.userData.color)
      const a = geo.attributes
      for (let i = 0; i < count; i++) {
        p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i))
        n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i))
        uv.push(a.uv.getX(i), a.uv.getY(i))
        const shade = obj.userData.shade?.(a.position.getX(i), a.position.getY(i), a.position.getZ(i)) ?? 1
        if (a.color) c.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i))
        else c.push(tint.r * shade, tint.g * shade, tint.b * shade)
      }
      const size = geo.index?.count ?? count
      for (let k = 0; k < size; k++) idx.push(offset + (geo.index?.getX(k) ?? k))
      geo.dispose()
    })
    node.clear()
    for (const [mat, { p, uv, n, c, idx }] of dest) {
      const geo = new T.BufferGeometry()
      for (const [key, data, size] of [
        ['position', p, 3],
        ['normal', n, 3],
        ['uv', uv, 2],
        ['color', c, 3],
      ])
        geo.setAttribute(key, new T.Float32BufferAttribute(data, size))
      geo.setIndex(idx)
      const obj = new T.Mesh(geo, mat)
      obj.castShadow = true
      obj.receiveShadow = true
      node.add(obj)
    }
    return node
  }
  function shape(parent, geo, color, x, y, z, mat = solid) {
    const obj = new T.Mesh(geo, mat)
    obj.userData.color = color
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  function ball(g, color, x, y, z, rx, ry = rx, rz = rx, n = 12) {
    const geom = new T.SphereGeometry(1, n, Math.ceil(n * 0.67))
    geom.scale(rx, ry, rz)
    return shape(g, geom, color, x, y, z)
  }
  function box(g, color, x, y, z, w, h, d, round = 0.02) {
    return shape(g, new RoundedBoxGeometry(w, h, d, 1, round), color, x, y, z)
  }
  function lathe(g, color, rows, steps = 20, mat = solid, u = 1, v = 1) {
    return shape(g, turned(rows, steps, u, v), color, 0, 0, 0, mat)
  }
  function piping(g, color, points, r, steps = 10) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => V(x, y, z)))
    return shape(g, new T.TubeGeometry(path, steps, r, 7, false), color, 0, 0, 0)
  }

  const base = group(root)
  const torso = group(root)
  const head = group(torso, 0, 1.98, 0.055)
  const body = group(torso),
    face = group(head)
  const axes = group(root),
    grip = group(axes),
    hands = [],
    eyes = [],
    brows = []
  const arms = []
  const mouth = group(head, 0, -0.376, 0.579)
  for (const s of [-1, 1]) {
    const shoe = group(base, s * 0.32, 0, -0.015)
    shoe.rotation.y = s * 0.23
    box(shoe, 0x321f22, 0, 0.081, 0.09, 0.472, 0.148, 0.66, 0.061)
    box(shoe, 0xac6037, 0, 0.135, 0.09, 0.474, 0.064, 0.664, 0.028)
    box(shoe, 0x884522, 0, 0.245, 0.094, 0.46, 0.261, 0.65, 0.1)
    box(shoe, 0x5a2b20, 0, 0.291, 0.057, 0.447, 0.182, 0.506, 0.072)
    box(shoe, 0x592c23, 0, 0.33, -0.013, 0.43, 0.19, 0.42, 0.088)
    ball(shoe, denim, -s * 0.045, 0.514, 0.003, 0.218, 0.33, 0.226, 16).rotation.z = 0.18 * s
    box(shoe, 0x374f67, 0, 0.433, 0, 0.471, 0.111, 0.472, 0.054)
    for (let i = 0; i < 2; i++) {
      box(shoe, 0xf1af62, 0, 0.347 + i * 0.039, 0.328 - i * 0.06, 0.198, 0.022, 0.044, 0.008)
      for (const sign of [-1, 1])
        ball(shoe, 0xe49243, 0.108 * sign, 0.347 + i * 0.039, 0.328 - i * 0.06, 0.024, 0.023, 0.022, 8)
    }
  }
  bake(base)
  ball(body, denim, 0, 0.662, 0, 0.487, 0.232, 0.387, 20)
  lathe(body, dark, [
    [0.64, 0.44, 0.34],
    [0.67, 0.505, 0.393],
    [0.774, 0.509, 0.407],
    [0.793, 0.463, 0.37],
  ])
  box(body, gold, 0, 0.712, 0.41, 0.242, 0.144, 0.044, 0.024)
  box(body, leather, 0, 0.712, 0.44, 0.156, 0.069, 0.02, 0.008)
  lathe(
    body,
    0xffffff,
    [
      [0.75, 0.44, 0.35],
      [0.78, 0.525, 0.416],
      [0.87, 0.561, 0.451],
      [1.07, 0.564, 0.452],
      [1.31, 0.547, 0.407],
      [1.43, 0.52, 0.372],
      [1.52, 0.447, 0.334],
      [1.57, 0.292, 0.264],
      [1.59, 0, 0],
    ],
    24,
    plaid,
    9,
    2.4,
  ).userData.shade = (x, y) => T.MathUtils.clamp((1.65 - y) * 2.8, 0.42, 1)
  for (const s of [-1, 1]) {
    const strap = group(body)
    strap.rotation.y = s * 0.53
    for (const [y, z, angle, len] of [
      [1.05, 0.462, -0.035, 0.565],
      [1.399, 0.413, -0.51, 0.235],
      [1.52, 0.285, -1.067, 0.22],
    ]) {
      box(strap, leather, 0, y, z, 0.112, len, 0.042, 0.012).rotation.x = angle
    }
    box(strap, 0xb26b34, 0, 0.86, 0.487, 0.124, 0.16, 0.031, 0.015)
    ball(strap, gold, 0, 0.855, 0.505, 0.032, 0.032, 0.017, 10)
  }
  for (let i = 0; i < 3; i++) ball(body, gold, 0, 0.9 + 0.16 * i, 0.452 - 0.012 * i, 0.031, 0.031, 0.014, 10)
  bake(body)

  // 眉・まぶた・口は独立して動く。
  ball(face, sh, 0, 0.058, -0.071, 0.614, 0.541, 0.553, 24)
  ball(face, skin, 0, 0.014, 0.033, 0.582, 0.505, 0.527, 32).userData.shade = (x, y) =>
    T.MathUtils.clamp((0.36 - y) * 4, 0.46, 1)
  lathe(
    face,
    hair,
    [
      [-0.585, 0, 0, 0, 0.223],
      [-0.571, 0.21, 0.208, 0, 0.222],
      [-0.51, 0.401, 0.369, 0, 0.18],
      [-0.412, 0.52, 0.476, 0, 0.126],
      [-0.24, 0.59, 0.534, 0, 0.071],
      [-0.156, 0.582, 0.513, 0, 0.044],
      [-0.096, 0.54, 0.419],
      [-0.065, 0, 0],
    ],
    28,
  )
  for (const s of [-1, 1]) {
    ball(face, skin, s * 0.579, 0.019, -0.008, 0.132, 0.153, 0.104, 16)
    ball(face, 0xee8157, s * 0.599, 0.022, 0.064, 0.077, 0.093, 0.048)
    ball(face, hair, s * 0.508, 0.09, 0.217, 0.086, 0.249, 0.11).rotation.z = -s * 0.102
    ball(face, sh, s * 0.476, 0.209, 0.041, 0.108, 0.146, 0.211)
    ball(face, 0xff8963, s * 0.346, -0.068, 0.434, 0.128, 0.062, 0.042, 16).rotation.y = s * 0.57
    for (const [x, y] of [
      [0.31, -0.058],
      [0.34, -0.035],
      [0.372, -0.062],
    ])
      ball(face, 0xffd596, s * x, y, 0.481 - (x - 0.336) * 0.62, 0.011, 0.011, 0.011, 8)
    const eye = group(head, s * 0.217, 0.061, 0.522)
    eye.rotation.y = s * 0.286
    ball(eye, 0x311616, 0, 0, 0, 0.067, 0.094, 0.039, 16).userData.shade = (x, y) =>
      1 + T.MathUtils.clamp(-100 * y - 1, 0, 4)
    ball(eye, 0xfff4db, -0.007, 0.036, 0.036, 0.021, 0.023, 0.009, 10)
    ball(eye, 0xf3c885, 0.017, -0.04, 0.032, 0.009, 0.009, 0.007, 8)
    eyes.push(bake(eye))
    const brow = group(head, s * 0.221, 0.203, 0.5)
    brow.rotation.y = s * 0.33
    ball(brow, sh, 0, 0, 0, 0.136, 0.042, 0.048, 14)
    brows.push(bake(brow))
    for (let i = 0; i < 3; i++) {
      const a = 0.38 + i * 0.4
      const lock = ball(
        face,
        [0x713522, 0x693021, 0x56271e][i],
        s * sin(a) * 0.506,
        -0.376 + 0.069 * i,
        cos(a) * 0.46 + 0.092,
        0.146,
        0.196,
        0.119,
        14,
      )
      lock.rotation.set(-0.32, a * s, -s * 0.32)
    }
    const whisker = group(face)
    whisker.rotation.y = s * 0.276
    const lobe = lathe(
      whisker,
      light,
      [
        [-0.087, 0.009, 0.009, 0.01 * s, 0.654],
        [-0.056, 0.061, 0.065, 0.01 * s, 0.654],
        [0.021, 0.103, 0.11, 0.012 * s, 0.654],
        [0.113, 0.107, 0.105, 0.036 * s, 0.654],
        [0.186, 0.074, 0.086, 0.059 * s, 0.636],
        [0.254, 0.038, 0.049, 0.032 * s, 0.606],
        [0.308, 0.002, 0.002, -0.046 * s, 0.572],
      ],
      16,
    )
    lobe.position.set(-0.144 * s, -0.224, 0)
    lobe.rotation.z = (-s * PI) / 2
    lobe.userData.shade = (x, y) => T.MathUtils.clamp(1 + (y + 0.18) * 3, 0.58, 1.15)
  }
  ball(face, 0x713521, 0, -0.461, 0.506, 0.155, 0.13, 0.102, 14)
  ball(face, 0xff8155, 0, -0.032, 0.585, 0.166, 0.126, 0.151, 24)
  ball(face, 0xffb781, -0.063, 0.018, 0.711, 0.043, 0.019, 0.013).rotation.y = -0.43
  ball(mouth, 0x33181c, 0, 0.003, 0, 0.105, 0.078, 0.054, 16)
  ball(mouth, 0xf47362, 0, -0.035, 0.033, 0.056, 0.026, 0.023)
  bake(mouth)
  const hat = group(face, 0, 0.299, -0.016)
  hat.rotation.z = 0.052
  lathe(
    hat,
    0xffffff,
    [
      [0.014, 0.59, 0.535],
      [0.128, 0.644, 0.577],
      [0.216, 0.62, 0.558, -0.02, -0.008],
      [0.33, 0.565, 0.508, -0.052, -0.021],
      [0.432, 0.481, 0.443, -0.096, -0.043],
      [0.499, 0.361, 0.361, -0.113, -0.063],
      [0.546, 0.221, 0.252, -0.122, -0.087],
      [0.563, 0.131, 0.137, -0.12, -0.093],
      [0.567, 0, 0, -0.115, -0.085],
    ],
    36,
    yarn,
    32,
    3,
  ).userData.shade = (x, y) => T.MathUtils.clamp((y - 0.37) * 4 + 0.42, 0.47, 1.09)
  lathe(
    hat,
    0xffffff,
    [
      [-0.045, 0.585, 0.551],
      [-0.029, 0.655, 0.601],
      [0.006, 0.687, 0.627],
      [0.146, 0.682, 0.621],
      [0.183, 0.659, 0.6],
      [0.187, 0.611, 0.561],
    ],
    36,
    yarn,
    54,
    2.55,
  )
  const label = group(hat)
  label.rotation.y = -0.5
  box(label, 0xe1974a, 0, 0.065, 0.63, 0.169, 0.174, 0.037, 0.018)
  for (let j = 0; j < 3; j++) {
    const w = 0.045 - j * 0.009,
      y = 0.036 + j * 0.026
    piping(
      label,
      leather,
      [
        [-w, y, 0.652],
        [0, y + w, 0.654],
        [w, y, 0.652],
      ],
      0.008,
      4,
    )
  }
  box(label, leather, 0, 0.054, 0.653, 0.016, 0.068, 0.015, 0.006)
  bake(face)

  // 肩から袖口まで一枚の布にして、肘を曲げたときのチェックの分断を防ぐ。
  function sleeve() {
    const sections = 16,
      arcSteps = 6,
      rows = 5 + arcSteps + 1 + 3
    const geometry = new T.BufferGeometry()
    const attr = () =>
      new T.BufferAttribute(new Float32Array((sections + 1) * rows * 3), 3).setUsage(T.DynamicDrawUsage)
    const pos = attr(),
      normals = attr(),
      uv = [],
      indices = []
    const periods = [0, 0.21, 0.41, 0.66, 0.91, 1.18, 1.35, 1.52, 1.69, 1.86, 2.03, 2.2, 2.44, 2.72, 3]
    for (let j = 0; j < rows; j++)
      for (let i = 0; i <= sections; i++) {
        uv.push((i / sections) * 4, periods[j])
        const a = j * (sections + 1) + i,
          b = a + sections + 1
        if (i < sections && j < rows - 1) indices.push(a, a + 1, b, a + 1, b + 1, b)
      }
    geometry.setAttribute('position', pos)
    geometry.setAttribute('normal', normals)
    geometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(pos.array.length).fill(1), 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    const mesh = shape(root, geometry, 0xffffff, 0, 0, 0, plaid)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    const u = V(),
      v = V(),
      plane = V(),
      x = V(),
      y = V(),
      p = V(),
      center = V(),
      n = V()
    let ix
    function ring(r, pitch = 0, inside = r) {
      for (let i = 0; i <= sections; i++) {
        const a = (i * TAU) / sections,
          w = sin(a),
          h = cos(a)
        n.copy(x)
          .multiplyScalar(Math.max(-inside, w * r))
          .addScaledVector(plane, h * r)
          .add(p)
        pos.setXYZ(ix, n.x, n.y, n.z)
        n.copy(x).multiplyScalar(w).addScaledVector(plane, h).addScaledVector(y, pitch).normalize()
        normals.setXYZ(ix++, n.x, n.y, n.z)
      }
    }
    return (start, bend, end) => {
      ix = 0
      const a = u.subVectors(bend, start).length(),
        b = v.subVectors(end, bend).length()
      u.normalize()
      v.normalize()
      const angle = u.angleTo(v)
      const half = Math.max(0.001, Math.tan(angle / 2))
      const d = Math.min(0.205 * half, 0.71 * a, 0.71 * b)
      const radius = d / half
      plane.crossVectors(u, v).normalize()
      y.copy(u)
      x.crossVectors(y, plane)
      p.copy(start).addScaledVector(u, -0.189)
      ring(0.006, -10)
      p.copy(start).addScaledVector(u, -0.157)
      ring(0.103, -1.61)
      p.copy(start).addScaledVector(u, -0.091)
      ring(0.172, -0.62)
      p.copy(start)
      ring(0.203, -0.14)
      p.copy(start).addScaledVector(u, (a - d) * 0.52)
      ring(0.204)
      center.copy(bend).addScaledVector(u, -d).addScaledVector(x, -radius)
      for (let i = 0; i <= arcSteps; i++) {
        const f = i / arcSteps
        y.copy(u).applyAxisAngle(plane, angle * f)
        x.crossVectors(y, plane)
        p.copy(center).addScaledVector(x, radius)
        ring(0.198 - 0.014 * f, 0.05, 0.94 * radius)
      }
      p.copy(end).addScaledVector(v, -(b - d) * 0.67)
      ring(0.18, 0.037)
      p.copy(end).addScaledVector(v, -(b - d) * 0.34)
      ring(0.174, 0.052)
      p.copy(end)
      ring(0.16, 0.066)
      pos.needsUpdate = normals.needsUpdate = true
    }
  }
  for (const s of [-1, 1]) {
    const hand = group(axes)
    ball(hand, 0xcf752c, 0, 0, 0, 0.163, 0.158, 0.157, 16)
    ball(hand, 0xea9737, 0, 0.002, s * -0.054, 0.165, 0.147, 0.116, 16)
    for (let i = 0; i < 3; i++) ball(hand, 0xffae39, 0.092, 0.086 * (i - 1), s * 0.045, 0.104, 0.059, 0.112, 14)
    ball(hand, 0xffbf55, -0.031, 0.071, s * 0.089, 0.083, 0.099, 0.105, 14).rotation.z = -0.62
    hands.push(bake(hand))
    const cuff = group(root)
    lathe(
      cuff,
      0xb56224,
      [
        [-0.073, 0.155],
        [-0.068, 0.195],
        [0.059, 0.169],
        [0.076, 0.141],
        [0.076, 0.032],
      ],
      16,
    )
    lathe(
      cuff,
      0xef972f,
      [
        [-0.079, 0.159],
        [-0.072, 0.197],
        [-0.044, 0.191],
        [-0.037, 0.173],
      ],
      16,
    )
    arms.push({ deform: sleeve(), cuff: bake(cuff) })
  }

  // 斧の柄の下側を握る手が主軸。上の手は打ち込みながら手元へ引き寄せる。
  const shaftLength = 1.47
  lathe(
    grip,
    0xba5b27,
    [
      [-0.243, 0, 0, 0, 0.068],
      [-0.24, 0.088, 0.088, 0, 0.068],
      [-0.208, 0.092, 0.092, 0, 0.054],
      [-0.117, 0.062, 0.062, 0, 0.01],
      [0.623, 0.066],
      [0.98, 0.072],
      [1.332, 0.086],
      [1.674, 0.083],
      [1.675, 0],
    ],
    14,
  )
  lathe(
    grip,
    0xfbb757,
    [
      [-0.234, 0.088, 0.088, 0, 0.067],
      [-0.229, 0.096, 0.096, 0, 0.064],
      [-0.195, 0.089, 0.089, 0, 0.047],
      [-0.191, 0.08, 0.08, 0, 0.045],
    ],
    14,
  )
  lathe(
    grip,
    dark,
    [
      [1.111, 0.075],
      [1.131, 0.092],
      [1.369, 0.093],
    ],
    14,
  )
  for (let i = 0; i < 3; i++)
    lathe(
      grip,
      0xf0a647,
      [
        [1.14 + i * 0.052, 0.09],
        [1.143 + i * 0.052, 0.097],
        [1.173 + i * 0.052, 0.097],
        [1.176 + i * 0.052, 0.09],
      ],
      14,
    )
  const headOfAxe = group(grip, 0, shaftLength, 0)
  box(headOfAxe, 0x38445a, -0.047, 0, 0, 0.378, 0.346, 0.255, 0.036)
  box(headOfAxe, 0x647487, -0.211, 0, 0, 0.111, 0.354, 0.261, 0.027)
  const profile = [
    [0.05, 0.153, 0.119, 0],
    [0.19, 0.174, 0.095, 0],
    [0.35, 0.214, 0.063, 0.016],
    [0.458, 0.282, 0.042, 0.032],
    [0.539, 0.318, 0.002, 0.049],
  ]
  function bladePart(from, to, color) {
    const pts = [],
      indices = [],
      colors = []
    const tint = new T.Color(color)
    const point = (j, h, d) => {
      const [x, y, z, c] = profile[j]
      pts.push(x - h * h * c, h * y, d * z)
      const v = 0.78 + 0.34 * (h + 1) + 0.77 * Math.exp(-((h + 0.14 + 0.23 * j) ** 2) * 24)
      colors.push(tint.r * v, tint.g * v, tint.b * v)
    }
    function surface(count, fn, reverse) {
      const offset = pts.length / 3
      for (let j = from; j <= to; j++)
        for (let i = 0; i <= count; i++) {
          fn(j, (i / count) * 2 - 1)
          if (i === count || j === to) continue
          const a = offset + (j - from) * (count + 1) + i,
            b = a + count + 1
          if (reverse) indices.push(a, a + 1, b, b, a + 1, b + 1)
          else indices.push(a, b, a + 1, b, b + 1, a + 1)
        }
    }
    for (const d of [-1, 1]) {
      surface(12, (j, h) => point(j, h, d), d === -1)
      surface(1, (j, z) => point(j, d, z), d === 1)
    }
    const b = new T.BufferGeometry()
    b.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    b.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    b.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pts.length / 3) * 2), 2))
    b.setIndex(indices)
    b.computeVertexNormals()
    shape(headOfAxe, b, color, 0, 0, 0)
  }
  bladePart(0, 2, 0x465978)
  bladePart(2, 3, 0x9fb8cd)
  bladePart(3, 4, 0xe1f6ff)
  ball(headOfAxe, gold, -0.041, 0, 0.131, 0.063, 0.063, 0.014, 14)
  bake(grip)
  const choose = armory(axes, grip, false)

  const dir = V(),
    shoulder = V(),
    elbow = V(),
    hand = V(),
    lateral = V(),
    normal = V(),
    frame = new T.Matrix4()
  const shaftAxis = V()
  function update(t, swing = 0, joy = 0, surprise = 0, tool = 'basic') {
    choose(tool)
    const s = swing,
      wind = sin(s * PI)
    const rest = 1 - s,
      breath = sin(t * 2.82)
    torso.rotation.set(s * 0.057 - surprise * 0.103, 0.689 + 0.235 * s, -s * 0.081 + surprise * 0.09)
    torso.position.set(0.066 * s - 0.058 * surprise, 0.015 * breath + 0.046 * joy - 0.066 * s, 0)
    head.rotation.set(
      -0.2 + 0.145 * s + 0.02 * sin(t * 2.82 - 0.74) - surprise * 0.075,
      -0.248 - 0.075 * s + 0.025 * sin(t * 1.77),
      -0.035 + 0.037 * joy + 0.1 * surprise,
    )
    const blink = Math.min(1, Math.abs(((t + 0.63) % 3.41) - 1.7) * 15)
    for (let i = 0; i < 2; i++) {
      eyes[i].scale.y = (0.06 + 0.94 * blink) * (1 + 0.32 * surprise - 0.45 * joy)
      eyes[i].scale.x = 1 + 0.13 * surprise
      brows[i].position.y = 0.205 + 0.015 * i + 0.007 * breath + 0.008 * joy + 0.024 * surprise
      brows[i].rotation.z = (2 * i - 1) * (0.115 - 0.3 * surprise)
    }
    mouth.scale.set(1 + 0.24 * joy - 0.35 * surprise, 0.58 + 0.58 * joy + surprise, 1)
    // 刃先の実位置から柄を逆算し、身長や呼吸にかかわらず同じ場所へ当てる。
    const theta = 1.12 * rest + 0.28 * s + 0.008 * breath * rest + 0.047 * surprise
    const az = 0.253 + 0.19 * s + 0.058 * wind
    lateral.set(sin(theta) * cos(az), -cos(theta), -sin(theta) * sin(az))
    shaftAxis.set(cos(theta) * cos(az), sin(theta), -cos(theta) * sin(az))
    normal.crossVectors(lateral, shaftAxis)
    frame.makeBasis(lateral, shaftAxis, normal)
    axes.quaternion.setFromRotationMatrix(frame)
    axes.position.set(
      0.503 * rest + 1.85 * s + 0.026 * wind - 0.08 * surprise,
      (1.323 + 0.015 * breath + 0.032 * joy) * rest + 1.1 * s + 0.026 * wind + 0.136 * surprise,
      0.617 * rest,
    )
    const reach = sin(0.28) * 0.539 + cos(0.28) * shaftLength
    axes.position.x -= reach * cos(0.443) * s
    axes.position.z += reach * sin(0.443) * s
    axes.position.y += (cos(0.28) * (tool === 'katana' ? 0.07 : 0.539) - sin(0.28) * shaftLength) * s
    hands[1].position.y = 0.513 - 0.164 * s
    for (let i = 0; i < 2; i++) {
      const sign = i * 2 - 1,
        { deform, cuff } = arms[i]
      hand.copy(axes.position).addScaledVector(shaftAxis, hands[i].position.y)
      shoulder
        .set(sign * 0.457, 1.321, 0.008)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      if (i === 0) elbow.set(-0.153 + 0.051 * s, 0.966 + 0.019 * breath + 0.042 * wind, 0.627 - 0.155 * s)
      else elbow.set(0.806 + 0.083 * s, 1.269 - 0.165 * s + 0.085 * wind, 0.077 + 0.133 * s)
      dir.subVectors(elbow, hand).normalize()
      cuff.position.copy(hand).addScaledVector(dir, 0.214)
      if (i === 0) {
        cuff.position.y += rest * 0.045
        cuff.position.z -= 0.062 + 0.075 * s
      }
      deform(shoulder, elbow, cuff.position)
      dir.subVectors(cuff.position, elbow).normalize()
      cuff.quaternion.setFromUnitVectors(up, dir)
    }
  }
  update(0)
  return { root, update }
}
