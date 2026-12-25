import * as T from 'three'
import { rng, paint } from './timber.js'
import { clamp, smooth } from './game.mjs'
// 小さな房と毛羽を描き、明るい日差しを受けた綿の縁を柔らかくする。
export function cotton() {
  const r = rng(7641)
  return paint(96, 96, (c) => {
    for (let i = 0; i < 540; i++) {
      const a = r() * Math.PI * 2,
        radius = r() ** 0.65 * 41
      const x = 48 + radius * Math.cos(a),
        y = 48 + radius * Math.sin(a)
      c.fillStyle = y > 63 ? '#dcc3a388' : i % 2 ? '#fffcebbd' : '#fff9f199'
      c.beginPath()
      c.ellipse(x, y, r() * 2 + 0.4, r() * 6 + 0.6, a, 0, Math.PI * 2)
      c.fill()
    }
  })
}
export function particles(world, real = false) {
  const rand = rng(62109)
  const node = new T.Object3D()
  const seeds = Array.from({ length: 146 }, () => Array.from({ length: 8 }, rand))
  const fluff = new T.InstancedMesh(
    real ? new T.PlaneGeometry(1.7, 1.8) : new T.IcosahedronGeometry(1, 1),
    real
      ? new T.MeshBasicMaterial({ map: cotton(), transparent: true, depthWrite: false, side: T.DoubleSide })
      : new T.MeshLambertMaterial({ color: 0xfffcf8 }),
    78,
  )
  const papers = new T.InstancedMesh(
    new T.PlaneGeometry(0.084, 0.156),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    146,
  )
  fluff.frustumCulled = papers.frustumCulled = false
  const colors = [0xf64d22, 0xffcf15, 0xfff194, 0x28b49d, 0xff8332, 0xfff8dd]
  for (let i = 0; i < 146; i++) papers.setColorAt(i, new T.Color(colors[i % 6]))
  world.add(fluff, papers)
  return (tear, party, w, h, reduced) => {
    fluff.visible = tear >= 0
    if (fluff.visible) {
      for (let i = 0; i < 78; i++) {
        const [a, b, c, d, e, f] = seeds[Math.floor(i / 3)]
        const t = tear * (1.1 - 0.25 * b),
          j = i % 3
        const size = (0.033 + 0.091 * e) * (j ? 0.68 : 1) * (1 - smooth((t - 0.57) / 0.44))
        const x = i % 2 ? 1 : -1
        node.position.set(
          (a - 0.5) * 5.7 * t + 0.045 * j * x,
          Math.max(0.02, 1.53 + (b * 5.9 + 0.06) * t - 8 * t * t + 0.065 * j),
          0.27 + c * t * 3.4 - 0.05 * j,
        )
        node.rotation.set(real ? -0.39 : 0, real ? 0 : 4 * f, t * d * 14)
        node.scale.set(size, size * (1 + 0.48 * d), size)
        node.updateMatrix()
        fluff.setMatrixAt(i, node.matrix)
      }
      fluff.instanceMatrix.needsUpdate = true
    }
    papers.visible = party >= 0 && !reduced
    if (papers.visible) {
      for (let i = 0; i < 146; i++) {
        const [a, b, c, d, e, f] = seeds[i]
        const t = Math.max(0, party - 0.15 * c - (i % 3) * 0.54)
        const x = (i % 2 ? 1 : -1) * (0.46 - (0.036 + a * 0.31) * t)
        node.position.set(
          x * w + 0.14 * Math.sin(t * 7 + d * 6),
          0.5 + h * ((1.42 + 0.9 * b) * t - 1.37 * t * t),
          2.5 + c,
        )
        node.rotation.set(t * 8, d + t * 3, t * (11 * e - 5))
        node.scale.setScalar(smooth(t * 11) * (1 - smooth((t - 1.05) / 0.45)) * (0.68 + f))
        node.updateMatrix()
        papers.setMatrixAt(i, node.matrix)
      }
      papers.instanceMatrix.needsUpdate = true
    }
  }
}
