import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const v = (x, y, z) => new T.Vector3(x, y, z)
const metal = (color, shine = 0.5, glow = 0) =>
  new T.MeshStandardMaterial({
    color,
    metalness: shine * 0.76,
    roughness: 0.92 - shine * 0.7,
    emissive: glow,
    side: T.DoubleSide,
  })

// 柄方向をY、刃先をXに統一。木こりの手・一人称の両方で刃の当たる位置をそろえる。
function forge(style, real) {
  const part = new T.Group()
  const add = (geom, mat, x, y, z = 0) => {
    const object = new T.Mesh(geom, mat)
    object.position.set(x, y, z)
    object.castShadow = object.receiveShadow = true
    part.add(object)
    return object
  }
  const katana = style === 'katana',
    stone = style === 'stone',
    legend = style === 'legend'
  const gold = metal(0xe4961c, 0.69, 0x351900)
  const bright = metal(0xffe690, 0.75, 0x5e2c00)
  const jade = metal(0x28e5e0, 0.42, 0x07545b)
  const ink = metal(0x112134, 0.28)
  const wood = metal(stone ? 0x854419 : style === 'gold' ? 0x75261c : 0x223447, 0.07)
  const lower = real ? -8.2 : -0.243
  const pole = (start, end, width, m) =>
    add(new T.CylinderGeometry(width, width, end - start, 16), m, 0, (start + end) / 2)
  const stop = katana ? 0.722 : 1.68
  pole(lower, stop, katana ? 0.063 : 0.073, wood)
  pole(lower, lower + 0.07, 0.089, gold)
  pole(stop - 0.075, stop, 0.084, stone ? ink : gold)
  if (katana) {
    const silver = metal(0xc0d7f9, 0.65, 0x1a2737)
    const edge = metal(0xf2ffff, 0.54, 0x557286)
    const rays = metal(0xac2922, 0.12)
    pole(0.686, 0.743, 0.185, gold)
    pole(0.732, 0.771, 0.116, ink)
    for (let i = 0; i < (real ? 18 : 8); ++i)
      pole(0.52 - 0.097 * i, 0.557 - 0.097 * i, 0.067, rays).rotation.z = (i % 2 ? -1 : 1) * 0.41
    // 鎬と刃文を分け、切っ先に行くほど刃幅を細くする。
    const curve = (t, u, d) => {
      const w = Math.min(1, (1 - t) * 9)
      return [
        -0.064 - 0.12 * t * t + u * 0.17 * w,
        0.759 + 1.094 * t,
        d * 0.038 * w * (u === 0 ? 0.52 : 1 - u),
      ]
    }
    for (const side of [-1, 1]) {
      for (const [lo, hi, mat] of [
        [0, 0.12, ink],
        [0.12, 0.62, silver],
        [0.62, 1, edge],
      ]) {
        const p = [],
          idx = []
        for (let j = 0; j <= 24; j++) {
          p.push(...curve(j / 24, lo, side), ...curve(j / 24, hi, side))
          const a = 2 * j
          if (j) idx.push(a - 2, a - 1, a, a, a - 1, a + 1)
        }
        const geo = new T.BufferGeometry()
        geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
        geo.setIndex(idx)
        geo.computeVertexNormals()
        add(geo, mat, 0, 0)
      }
    }
    pole(0.755, 0.849, 0.094, gold)
  } else if (stone) {
    const rock = new T.IcosahedronGeometry(1, 1)
    const points = rock.attributes.position
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        y = points.getY(i),
        z = points.getZ(i)
      const r = 1 + 0.07 * Math.sin(31 * x + 74 * y + 39 * z)
      points.setXYZ(i, x * 0.404 * r, y * 0.284 * r, z * 0.193 * (1 - 0.72 * Math.pow(Math.max(x, 0), 2)) * r)
    }
    rock.computeVertexNormals()
    add(rock, metal(0x59545a, 0.16), 0.13, 1.45)
    const cord = metal(0xd4a261, 0)
    for (const d of [-1, 1]) {
      const loop = add(new T.TorusGeometry(0.256, 0.025, 7, 40), cord, 0.009 + d * 0.043, 1.452)
      loop.scale.x = 0.83
      loop.rotation.set(d * 0.094, Math.PI / 2, 0)
      loop.rotation.z = d * 0.16
    }
    for (let j = 0; j < 4; j++) pole(1.03 + j * 0.048, 1.075 + j * 0.048, 0.087, cord)
  } else {
    const blade = (profile, mat, thickness) => {
      const path = new T.Shape(profile.map(([x, y]) => new T.Vector2(x, y)))
      const geom = new T.ExtrudeGeometry(path, {
        depth: thickness,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.014,
        bevelSegments: 2,
      })
      add(geom, mat, 0, 1.47, -thickness / 2)
    }
    if (legend) {
      for (const d of [-1, 1]) {
        const wing = [
          [0, 0.117],
          [0.221, 0.195],
          [0.413, 0.333],
          [0.49, 0.145],
          [0.523, 0],
          [0.49, -0.177],
          [0.425, -0.328],
          [0.19, -0.158],
          [0, -0.118],
        ]
        blade(
          wing.map(([x, y]) => [x * d, y]),
          jade,
          0.061,
        )
        blade(
          wing.map(([x, y]) => [x * d * 0.849, y * 0.958]),
          ink,
          0.119,
        )
        blade(
          [
            [0, 0.039],
            [0.199 * d, 0.075],
            [0.321 * d, 0.148],
            [0.262 * d, 0],
            [0.321 * d, -0.138],
            [0.162 * d, -0.058],
            [0, -0.064],
          ],
          gold,
          0.128,
        )
      }
    } else {
      blade(
        [
          [-0.176, 0.149],
          [0.21, 0.153],
          [0.47, 0.314],
          [0.532, 0.154],
          [0.53, -0.171],
          [0.46, -0.302],
          [0.194, -0.141],
          [-0.176, -0.141],
        ],
        bright,
        0.09,
      )
      blade(
        [
          [-0.159, 0.148],
          [0.194, 0.144],
          [0.36, 0.236],
          [0.429, 0.038],
          [0.369, -0.243],
          [0.171, -0.139],
          [-0.159, -0.141],
        ],
        gold,
        0.158,
      )
      add(new RoundedBoxGeometry(0.119, 0.377, 0.218, 2, 0.026), gold, -0.189, 1.47)
    }
    for (const d of [-1, 1]) {
      add(new T.TorusGeometry(0.086, 0.023, 8, 36), bright, 0, 1.47, d * 0.111)
      add(new T.OctahedronGeometry(0.081), jade, 0, 1.47, d * 0.113)
    }
    for (let i = 0; i < 4; i++)
      pole(1.043 + i * 0.063, 1.087 + i * 0.063, 0.085, i % 2 ? gold : legend ? jade : ink)
  }
  if (real) {
    part.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v(0, -1, 0), v(0, 0, -1), v(1, 0, 0)))
    part.position.set(0, katana ? 0.07 : 0.539, 1.47)
  }
  return part
}

export function armory(parent, original, real) {
  const models = new Map([['basic', original]])
  let current = original
  return (style = 'basic') => {
    if (!['basic', 'gold', 'legend', 'katana', 'stone'].includes(style)) style = 'basic'
    if (!models.has(style)) {
      const model = forge(style, real)
      parent.add(model)
      models.set(style, model)
    }
    const next = models.get(style)
    if (next !== current) {
      current.visible = false
      current = next
      next.visible = true
    }
  }
}
