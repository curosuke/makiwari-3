import * as THREE from 'three'

// 首、腰、耳、尻尾は独立。動かない細部は組み立て時に頂点色つきのメッシュへまとめる。
const { sin, cos, PI } = Math
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const C = (v) => new THREE.Color(v)
const fur = 0xf77c25,
  cream = 0xffefcc,
  paw = 0x512935,
  ink = 0x301d27
const denim = 0x276099,
  edge = 0x173c61,
  gold = 0xffbd37

function group(parent, x = 0, y = 0, z = 0) {
  const obj = new THREE.Group()
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}

function piece(parent, geo, color, x, y, z) {
  const mesh = new THREE.Mesh(geo, null)
  mesh.position.set(x, y, z)
  mesh.userData.tint = C(color)
  parent.add(mesh)
  return mesh
}

function oval(p, color, x, y, z, a, b, c, n = 12) {
  const m = piece(p, new THREE.SphereGeometry(1, n, Math.ceil(n * 0.68)), color, x, y, z)
  m.scale.set(a, b, c)
  return m
}

function stroke(p, color, r, pts, steps = 8) {
  const line = new THREE.CatmullRomCurve3(pts.map((v) => V(...v)))
  return piece(p, new THREE.TubeGeometry(line, steps, r, 6), color, 0, 0, 0)
}

// 水平断面を積み、輪郭と模様を同じ面で制御する。
function surface(p, sides, levels, point) {
  const pos = [],
    tint = [],
    ix = []
  for (let i = 0; i <= levels; i++) {
    for (let j = 0; j < sides; j++) {
      const t = (j * 2 * PI) / sides
      const [x, y, z, c] = point(i, sin(t), cos(t))
      pos.push(x, y, z)
      tint.push(...C(c).toArray())
      if (i === levels) continue
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      ix.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return piece(p, g, 0xffffff, 0, 0, 0)
}

// 各断面は高さ・中心x・中心z・横半径・奥行半径・色。
function loft(p, rows, n = 16) {
  return surface(p, n, rows.length - 1, (i, s, c) => {
    const [y, x, z, w, d, color] = rows[i]
    return [x + s * w, y, z + c * d, color]
  })
}

function bake(parent, material) {
  parent.updateWorldMatrix(true, true)
  const inverse = parent.matrixWorld.clone().invert()
  const positions = [],
    normals = [],
    colors = [],
    indices = []
  parent.traverse((part) => {
    if (!part.isMesh) return
    const g = part.geometry,
      k = positions.length / 3
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, part.matrixWorld))
    positions.push(...g.attributes.position.array)
    normals.push(...g.attributes.normal.array)
    if (g.attributes.color) colors.push(...g.attributes.color.array)
    else {
      const { r, g: green, b } = part.userData.tint
      for (let i = 0; i < g.attributes.position.count; ++i) colors.push(r, green, b)
    }
    for (const i of g.index.array) indices.push(k + i)
    g.dispose()
  })
  parent.clear()
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  const mesh = new THREE.Mesh(g, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function makeHead(node, mat) {
  // 頬の白い毛は、鼻の下から両側の毛先へなだらかに反らせる。
  const skull = group(node)
  surface(skull, 48, 20, (i, s, c) => {
    const band = -0.143 + 0.135 * Math.abs(s) ** 5 + 0.081 * Math.exp(-16 * s * s) - 0.35 * Math.max(0, -c)
    const a =
      i < 9
        ? -PI / 2 + ((PI / 2 + band / 0.5) * i) / 8
        : band / 0.5 + 0.013 + ((PI / 2 - band / 0.5 - 0.013) * (i - 9)) / 11
    const h = sin(a),
      w = cos(a)
    const tint = i < 4 ? 0xf4c98e : i < 9 ? cream : i < 14 ? fur : 0xff932a
    return [s * w * 0.64 * (1 - 0.085 * h), h * 0.5, c * w * 0.525, tint]
  })
  for (const d of [-1, 1]) {
    // 頬の両脇に流れる、重なった白い毛束。
    for (let i = 0; i < 2; i++) {
      const tuft = group(skull, d * (0.455 - i * 0.036), -0.195 - i * 0.078, 0.067)
      tuft.rotation.z = -d * (1.17 + i * 0.29)
      loft(tuft, [
        [-0.14, 0, 0, 0.005, 0.005, cream],
        [0, 0, 0, 0.145, 0.25, cream],
        [0.115, 0, 0, 0.126, 0.21, cream],
        [0.212, 0, 0, 0.076, 0.126, cream],
        [0.285 - i * 0.02, -d * 0.035, 0, 0.028, 0.045, cream],
        [0.305 - i * 0.02, -d * 0.057, 0, 0.001, 0.001, cream],
      ])
    }
    const blush = group(skull, d * 0.415, -0.067, 0.399)
    blush.rotation.y = d * 0.6
    oval(blush, 0xf85d39, 0, 0, 0, 0.081, 0.037, 0.014)
    for (const [x, y] of [
      [-0.033, 0.003],
      [0, 0.013],
      [0.029, 0],
    ]) {
      oval(blush, 0xffcf8d, x, y, 0.013, 0.009, 0.009, 0.005, 7)
    }
    oval(skull, cream, d * 0.096, -0.135, 0.485, 0.155, 0.115, 0.111, 18).rotation.z = d * 0.23
  }
  // 鼻先と鼻のハイライト。
  loft(
    skull,
    [
      [-0.128, 0, 0.6, 0.002, 0.003, ink],
      [-0.112, 0, 0.6, 0.041, 0.035, ink],
      [-0.067, 0, 0.597, 0.084, 0.057, ink],
      [-0.043, 0, 0.594, 0.087, 0.057, ink],
      [-0.023, 0, 0.594, 0.066, 0.041, ink],
      [-0.016, 0, 0.594, 0.001, 0.001, ink],
    ],
    20,
  )
  oval(skull, 0xb98b76, -0.025, -0.041, 0.647, 0.022, 0.008, 0.005, 9)
  stroke(
    skull,
    ink,
    0.01,
    [
      [0, -0.112, 0.594],
      [0, -0.142, 0.586],
      [0, -0.163, 0.576],
    ],
    4,
  )
  for (const d of [-1, 1]) {
    stroke(
      skull,
      ink,
      0.011,
      [
        [0, -0.162, 0.577],
        [d * 0.049, -0.191, 0.581],
        [d * 0.103, -0.183, 0.586],
        [d * 0.134, -0.157, 0.591],
      ],
      10,
    )
  }
  // 向きを少しずつずらした前髪。
  for (let i = 0; i < 3; i++) {
    const tuft = group(skull, -0.124 + i * 0.089, 0.432, 0.115 - i * 0.043)
    tuft.rotation.z = -0.34 - i * 0.29
    loft(
      tuft,
      [
        [-0.1, 0, 0, 0.005, 0.005, fur],
        [0, 0, 0, 0.105, 0.109, 0xff9024],
        [0.073, 0, 0, 0.089, 0.081, 0xff972b],
        [0.142 - i * 0.012, 0.022, 0, 0.043, 0.051, 0xffa73b],
        [0.182 - i * 0.011, 0.068, -0.025, 0.001, 0.001, 0xffb341],
      ],
      12,
    )
  }
  bake(skull, mat)
}

function makeEar(head, d, mat) {
  const ear = group(head, 0.36 * d, 0.284, -0.01)
  ear.rotation.y = d * 0.28
  // 同じ輪郭から外耳と内耳を一体成形。白いふちは少し手前に盛り上げる。
  const outline = new THREE.CatmullRomCurve3(
    [
      V(0.015, -0.092, 0),
      V(0.19, -0.06, 0),
      V(0.25, 0.041, 0),
      V(0.236, 0.223, 0),
      V(0.192, 0.403, 0),
      V(0.131, 0.542, 0),
      V(0.091, 0.568, 0),
      V(0.049, 0.558, 0),
      V(-0.091, 0.422, 0),
      V(-0.193, 0.257, 0),
      V(-0.246, 0.069, 0),
      V(-0.183, -0.058, 0),
    ],
    true,
  )
  const bands = [
    [0.001, -0.113, fur],
    [0.62, -0.097, fur],
    [0.884, -0.063, fur],
    [0.985, -0.02, fur],
    [1, 0.027, fur],
    [0.964, 0.079, fur],
    [0.872, 0.112, 0xff9436],
    [0.766, 0.128, 0xffab56],
    [0.752, 0.131, 0xffdc97],
    [0.69, 0.144, cream],
    [0.564, 0.148, cream],
    [0.533, 0.14, 0xffc084],
    [0.504, 0.126, 0xfb8866],
    [0.436, 0.114, 0xf16b4e],
    [0.32, 0.108, 0xe7573d],
    [0.001, 0.105, 0xcb432f],
  ]
  surface(ear, 48, bands.length - 1, (i, s, c) => {
    const t = (1 + (d * Math.atan2(s, c)) / (PI * 2)) % 1
    const point = outline.getPointAt(t)
    const [r, z, tint] = bands[i]
    const y = 0.152 + (point.y - 0.152) * r
    const tip = THREE.MathUtils.smoothstep(y, 0.344, 0.474)
    const color = C(tint).convertLinearToSRGB().lerp(C(ink).convertLinearToSRGB(), tip).convertSRGBToLinear()
    return [d * (0.031 + (point.x - 0.031) * r), y, z * (1 - 0.49 * y), color]
  })
  bake(ear, mat)
  return ear
}

function makeEye(head, d, mat) {
  const base = group(head, 0.26 * d, 0.057, 0.475)
  base.rotation.y = d * 0.375
  base.rotation.x = -0.098
  const eye = group(base),
    smile = group(base),
    brow = group(base, 0, 0.178, -0.032)
  surface(eye, 24, 18, (i, s, c) => {
    const a = (i / 18 - 0.5) * PI,
      w = cos(a),
      h = sin(a)
    const arc = h + 0.48 + 0.46 * (-s * s * w * w)
    const color = C(0x914828).lerp(C(0x271823), i <= 2 ? 1 : THREE.MathUtils.smoothstep(arc, -0.14, 0.15))
    return [0.081 * s * w, 0.111 * h, 0.05 * c * w, color]
  })
  oval(eye, 0xfffef5, -0.022, 0.052, 0.043, 0.026, 0.026, 0.012)
  oval(eye, 0xffdfa4, 0.026, -0.041, 0.046, 0.012, 0.012, 0.006, 8)
  stroke(smile, ink, 0.017, [
    [-0.077, -0.006, 0.008],
    [-0.046, 0.037, 0.024],
    [0, 0.054, 0.028],
    [0.046, 0.037, 0.024],
    [0.077, -0.006, 0.008],
  ])
  oval(brow, 0xffdf9e, 0, 0, 0, 0.071, 0.031, 0.023).rotation.z = -0.22 * d
  bake(eye, mat)
  bake(smile, mat)
  bake(brow, mat)
  return { eye, smile, brow }
}

function makeTorso(body, mat) {
  const torso = group(body)
  loft(
    torso,
    [
      [-0.244, 0, 0, 0.016, 0.014, edge],
      [-0.21, 0, 0, 0.258, 0.203, denim],
      [-0.151, 0, 0, 0.363, 0.282, denim],
      [-0.03, 0, 0, 0.407, 0.327, denim],
      [0.096, 0, 0, 0.404, 0.324, denim],
      [0.15, 0, 0, 0.395, 0.321, edge],
      [0.156, 0, 0, 0.393, 0.319, fur],
      [0.285, 0, 0, 0.36, 0.309, fur],
      [0.433, 0, 0, 0.314, 0.26, fur],
      [0.56, 0, 0, 0.238, 0.194, fur],
      [0.623, 0, 0, 0.001, 0.001, fur],
    ],
    24,
  )
  oval(torso, cream, 0, 0.358, 0.168, 0.253, 0.248, 0.139, 16)
  loft(torso, [
    [-0.072, 0, 0.265, 0.116, 0.019, denim],
    [0.005, 0, 0.257, 0.246, 0.092, denim],
    [0.195, 0, 0.251, 0.229, 0.089, denim],
    [0.268, 0, 0.245, 0.224, 0.081, 0x4886ae],
    [0.291, 0, 0.245, 0.221, 0.079, denim],
    [0.293, 0, 0.245, 0.001, 0.001, denim],
  ])
  for (const d of [-1, 1]) {
    stroke(
      torso,
      denim,
      0.052,
      [
        [d * 0.178, 0.241, 0.274],
        [d * 0.206, 0.374, 0.243],
        [d * 0.219, 0.475, 0.115],
        [d * 0.211, 0.464, -0.132],
        [d * 0.21, 0.13, -0.242],
      ],
      12,
    )
    stroke(
      torso,
      0x5593b9,
      0.009,
      [
        [d * 0.203, 0.247, 0.311],
        [d * 0.225, 0.376, 0.278],
        [d * 0.252, 0.468, 0.142],
      ],
      7,
    )
    oval(torso, edge, d * 0.178, 0.243, 0.311, 0.048, 0.047, 0.021)
    oval(torso, gold, d * 0.178, 0.245, 0.328, 0.035, 0.035, 0.014)
    oval(torso, 0xffeda2, d * 0.185, 0.254, 0.341, 0.013, 0.013, 0.004, 7)
    stroke(
      torso,
      0x568cae,
      0.009,
      [
        [d * 0.35, 0.128, 0.14],
        [d * 0.297, 0.056, 0.226],
        [d * 0.218, 0.029, 0.284],
      ],
      5,
    )
    for (let j = 0; j < 4; j++) {
      oval(torso, 0xffbc64, d * (0.017 + j * 0.034), 0.171, 0.351 - 0.003 * j, 0.012, 0.004, 0.004, 6)
    }
  }
  oval(torso, edge, 0, 0.077, 0.323, 0.139, 0.103, 0.03, 14)
  oval(torso, 0x34719e, 0, 0.084, 0.329, 0.13, 0.093, 0.03, 14)
  oval(torso, gold, -0.023, 0.058, 0.362, 0.022, 0.037, 0.005, 8).rotation.z = 0.743
  oval(torso, 0xffde75, 0.023, 0.075, 0.362, 0.022, 0.052, 0.005, 8).rotation.z = -0.678
  // 首に巻いた赤いスカーフと、横へ流す結び目。
  oval(torso, 0xb52429, 0, 0.455, 0, 0.394, 0.105, 0.351, 20)
  oval(torso, 0xe84429, 0, 0.52, 0, 0.409, 0.098, 0.37, 20)
  const knot = group(torso, 0.334, 0.453, 0.179)
  oval(knot, 0xf54623, 0, 0, 0, 0.095, 0.084, 0.075)
  for (let i = 0; i < 2; i++) {
    const cloth = group(knot, 0, 0, 0)
    cloth.rotation.z = -2.36 + i * 0.74
    loft(
      cloth,
      [
        [-0.03, 0, 0, 0.004, 0.003, 0xa62423],
        [0.108, 0, 0, 0.075, 0.042, 0xe13c22],
        [0.175, 0.007, 0, 0.07, 0.035, 0xff572a],
        [0.179, 0.008, 0, 0.069, 0.035, cream],
        [0.201, 0.01, 0, 0.065, 0.032, cream],
        [0.205, 0.01, 0, 0.064, 0.031, 0xff572a],
        [0.282, -0.013, 0, 0.028, 0.021, 0xff572a],
        [0.314, -0.029, 0, 0.003, 0.002, 0xf74623],
      ],
      10,
    )
  }
  oval(knot, 0xb52716, 0.021, 0, 0.048, 0.076, 0.074, 0.034)
  oval(knot, 0xf6aa24, 0.027, 0, 0.064, 0.063, 0.063, 0.031)
  oval(knot, 0xffda57, 0.031, 0.006, 0.075, 0.048, 0.05, 0.024)
  oval(knot, 0xfff3c4, 0.021, 0.026, 0.097, 0.019, 0.01, 0.006, 8)
  bake(torso, mat)
}

function makeTail(body, mat) {
  const tail = group(body, 0.056, -0.028, -0.237)
  const path = new THREE.CatmullRomCurve3([
    V(0, 0, 0),
    V(0.312, -0.091, -0.024),
    V(0.647, -0.068, -0.016),
    V(1.023, 0.13, 0.05),
    V(1.166, 0.412, 0.128),
    V(1.156, 0.765, 0.158),
    V(1.287, 1.077, 0.185),
  ])
  const knots = [
    0, 0.075, 0.165, 0.225, 0.285, 0.336, 0.382, 0.439, 0.484, 0.537, 0.573, 0.617, 0.625, 0.68, 0.726, 0.79,
    0.853, 0.914, 0.959, 1,
  ]
  const widths = [
    0.006, 0.116, 0.173, 0.226, 0.265, 0.304, 0.335, 0.355, 0.363, 0.365, 0.359, 0.346, 0.343, 0.317, 0.279,
    0.217, 0.155, 0.092, 0.044, 0.002,
  ]
  surface(tail, 36, knots.length - 1, (i, s, c) => {
    const ripple = i === 11 || i === 12 ? 0.019 * cos(3 * Math.atan2(s, c)) : 0
    const u = knots[i] + ripple,
      center = path.getPointAt(u),
      dir = path.getTangentAt(u)
    const w = widths[i] - ripple * 0.48
    const color = i < 3 ? 0xba4421 : i < 7 ? 0xe95f1c : i < 12 ? fur : cream
    return [center.x + dir.y * s * w, center.y - dir.x * s * w, center.z + c * w * 0.97, color]
  })
  bake(tail, mat)
  return tail
}

// 肘の曲がりと手首の位置に合わせて、ひと続きの腕の各断面を動かす。
function makeArm(root, d, mat) {
  const rings = [
    [-0.075, 0.019, fur],
    [-0.032, 0.109, fur],
    [0, 0.136, fur],
    [0.078, 0.145, fur],
    [0.19, 0.149, fur],
    [0.303, 0.147, fur],
    [0.41, 0.142, 0xf97722],
    [0.492, 0.139, 0xf37022],
    [0.56, 0.137, 0xe36121],
    [0.63, 0.134, 0xbe4821],
    [0.69, 0.131, 0x883120],
    [0.785, 0.128, paw],
    [0.88, 0.128, paw],
    [0.972, 0.113, paw],
    [1.037, 0.057, paw],
  ]
  const n = 14,
    sides = Array.from({ length: n }, (_, i) => [sin((i * 2 * PI) / n), cos((i * 2 * PI) / n)])
  const g = new THREE.BufferGeometry()
  const xyz = new THREE.BufferAttribute(new Float32Array(rings.length * n * 3), 3)
  xyz.setUsage(THREE.DynamicDrawUsage)
  const colors = [],
    indices = []
  for (let i = 0; i < rings.length; i++) {
    const tint = C(rings[i][2])
    for (let j = 0; j < n; j++) {
      colors.push(tint.r, tint.g, tint.b)
      if (i === rings.length - 1) continue
      const a = i * n + j,
        b = i * n + ((j + 1) % n)
      indices.push(a, b, a + n, b, b + n, a + n)
    }
  }
  g.setAttribute('position', xyz)
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  const mesh = new THREE.Mesh(g, mat)
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  root.add(mesh)
  const delta = V(),
    bend = V(),
    lateral = V(),
    nose = V(),
    tangent = V(),
    center = V()
  return (shoulder, hand, reach) => {
    delta.subVectors(hand, shoulder)
    bend.set(0.71 * d, -1, 0.53 * d)
    bend.addScaledVector(delta, -bend.dot(delta) / delta.lengthSq()).normalize()
    lateral.crossVectors(delta, bend).normalize()
    bend.multiplyScalar(Math.min(0.211 - 0.157 * reach, delta.lengthSq() * 0.723))
    for (let i = 0; i < rings.length; i++) {
      const [u, r] = rings[i]
      center
        .copy(shoulder)
        .addScaledVector(delta, u)
        .addScaledVector(bend, 4 * u * (1 - u))
      tangent
        .copy(delta)
        .addScaledVector(bend, 4 - 8 * u)
        .normalize()
      nose.crossVectors(lateral, tangent)
      for (let j = 0; j < n; j++) {
        const [s, c] = sides[j]
        xyz.setXYZ(
          i * n + j,
          center.x + r * (lateral.x * s + nose.x * c),
          center.y + r * (lateral.y * s + nose.y * c),
          center.z + r * (lateral.z * s + nose.z * c),
        )
      }
    }
    xyz.needsUpdate = true
    g.computeVertexNormals()
  }
}

function makeLimb(root, d, mat) {
  const boot = group(root, d * 0.225, 0, d * 0.111)
  boot.rotation.y = -0.523 + d * 0.167
  oval(boot, paw, 0, 0.112, 0.044, 0.176, 0.118, 0.249, 16)
  for (let i = -1; i <= 1; i++)
    oval(boot, 0x633134, i * 0.08, 0.092, 0.221 - 0.026 * Math.abs(i), 0.067, 0.071, 0.084, 9)
  oval(boot, 0x4382aa, 0, 0.211, -0.025, 0.168, 0.083, 0.163, 16)
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.35
    oval(boot, 0xffb74b, 0.167 * sin(a), 0.213, 0.161 * cos(a) - 0.025, 0.019, 0.007, 0.006, 6).rotation.y = a
  }
  bake(boot, mat)
  const leg = group(root),
    poseArm = makeArm(root, d, mat)
  oval(leg, denim, 0, 0, 0, 0.16, 0.5, 0.159, 14)
  bake(leg, mat)
  const hand = group(root)
  oval(hand, paw, 0, -0.009, 0, 0.143, 0.151, 0.148, 16)
  for (let i = -1; i <= 1; i++) {
    oval(hand, 0x602f33, -0.078 + 0.015 * Math.abs(i), i * 0.071, 0.022, 0.091, 0.063, 0.114)
  }
  oval(hand, 0x713836, -0.021, 0.092, -d * 0.085, 0.099, 0.076, 0.075)
  bake(hand, mat)
  const axis = V(0, 1, 0),
    vec = V(),
    shoulder = V(),
    hip = V(),
    ankle = V()
  function span(node, start, end, pad) {
    vec.subVectors(end, start)
    node.scale.y = vec.length() + pad
    node.quaternion.setFromUnitVectors(axis, vec.normalize())
    node.position.lerpVectors(start, end, 0.5)
  }
  return (body, reach, bounce, surprise, grip, t, happy) => {
    const step = (0.135 - d * 0.135) * reach
    boot.position.set(0.212 * d - step, bounce + 0.061 * sin((step * PI) / 0.27), 0.116 * d + step * 0.177)
    hip.set(d * 0.195, -0.074, 0).applyMatrix4(body.matrix)
    ankle.copy(boot.position)
    ankle.y += 0.195
    span(leg, ankle, hip, 0.248)
    shoulder.set(d * 0.266, 0.313, 0.024).applyMatrix4(body.matrix)
    // 丸太の外周を両手で挟む。置き終えると胸元へ戻す。
    const rest = 1 - grip
    hand.position.set(
      -0.505 - 0.92 * reach + 0.007 * d + rest * (0.203 + d * (0.17 + 0.101 * surprise)),
      1.102 -
        0.028 * d +
        0.16 * sin(PI * reach) * grip +
        rest * (-0.128 - 0.033 * d + 0.026 * sin(t * 3.8) + 0.176 * happy + 0.238 * surprise) +
        bounce,
      0.522 - 0.34 * reach + 0.221 * d + rest * (-0.051 - 0.106 * d),
    )
    hand.rotation.z = -0.287 + 0.203 * reach - 0.254 * surprise - 0.327 * rest
    hand.rotation.y = d * 0.321
    poseArm(shoulder, hand.position, reach)
  }
}

export default function createFox() {
  const root = new THREE.Group()
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 15, specular: 0x17110e })
  const body = group(root),
    head = group(body, 0, 1.023, 0.02)
  makeTorso(body, mat)
  makeHead(head, mat)
  const ears = [-1, 1].map((d) => makeEar(head, d, mat))
  const eyes = [-1, 1].map((d) => makeEye(head, d, mat))
  const limbs = [-1, 1].map((d) => makeLimb(root, d, mat))
  const tail = makeTail(body, mat)
  const mouth = group(head, 0, -0.201, 0.549)
  oval(mouth, ink, 0, 0, 0, 0.071, 0.074, 0.035)
  oval(mouth, 0xe6655c, 0, -0.034, 0.022, 0.039, 0.026, 0.011)
  bake(mouth, mat)
  function update(t, reach = 0, blinkHappy = 0, surprise = 0, carry = 0) {
    const happy = blinkHappy * (1 - surprise)
    const breath = sin(t * 3.8)
    const bounce = 0.055 * happy + 0.087 * surprise
    body.position.set(-0.412 * reach, 0.572 + 0.013 * breath - 0.047 * reach + bounce, 0.084 * reach)
    body.rotation.set(0.06 * reach, -0.585 - 0.352 * reach, 0.283 * reach - 0.076 * surprise, 'ZXY')
    body.updateMatrix()
    head.position.y = 1.023 + 0.029 * reach
    head.rotation.set(
      -0.093 + 0.074 * reach - 0.08 * surprise - 0.086 * happy + 0.016 * breath,
      0.001 + 0.192 * reach + 0.038 * sin(t * 1.24),
      -0.058 + 0.043 * sin(t * 2.1) - 0.134 * reach + 0.096 * surprise,
    )
    tail.rotation.set(
      0.095 * sin(t * 5.1),
      0.785 + 0.367 * reach + 0.163 * sin(t * 3.45),
      -0.031 + 0.074 * sin(t * 4.93) + 0.189 * happy,
    )
    const blink = Math.min(1, Math.abs((t % 4.05) - 3.67) * 18 + surprise)
    const twitch = Math.exp(-(((t % 5.13) - 3.4) ** 2) * 28) * sin((t % 5.13) * 32)
    for (let i = 0; i < 2; ++i) {
      const d = i * 2 - 1
      ears[i].rotation.z =
        -d *
        (0.244 +
          0.139 * reach +
          0.168 * happy -
          0.154 * surprise +
          0.024 * sin(t * 5.1 + i) +
          0.119 * i * twitch)
      const eye = eyes[i]
      eye.smile.visible = happy > 0.44 || blink < 0.54
      eye.smile.scale.y = Math.max(0.44, 1.72 * happy - 0.72)
      eye.eye.visible = !eye.smile.visible
      eye.eye.scale.set(1 + 0.22 * surprise, Math.max(0.075, blink - 1.99 * happy) + 0.153 * surprise, 1)
      eye.brow.position.y = 0.178 + 0.055 * surprise + 0.011 * happy
      eye.brow.position.z = -0.032 - 0.023 * surprise
      eye.brow.rotation.z = d * (0.16 * happy - 0.21 * surprise)
      limbs[i](body, reach, bounce, surprise, Math.max(carry, reach), t, happy)
    }
    mouth.visible = happy + surprise > 0.07
    mouth.scale.set(0.68 + happy, 0.78 * happy + surprise, 1)
  }
  update(0)
  return { root, update }
}
