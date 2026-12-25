import * as T from 'three'
import { paint, rng } from './timber.js'
import { smooth, clamp } from './game.mjs'
const { PI, sin, cos } = Math
function maple() {
  const shape = new T.Shape()
  shape.moveTo(0, -0.5)
  const half = [
    [0.064, -0.33],
    [0.34, -0.38],
    [0.29, -0.28],
    [0.54, -0.08],
    [0.43, -0.03],
    [0.49, 0.15],
    [0.32, 0.1],
    [0.3, 0.22],
    [0.15, 0.04],
    [0.22, 0.4],
    [0.12, 0.34],
    [0, 0.61],
  ]
  for (const [x, y] of half) shape.lineTo(x, y)
  for (const [x, y] of half.reverse()) shape.lineTo(-x, y)
  shape.closePath()
  return new T.ShapeGeometry(shape)
}
function flecks(geometry, material, count, palette, r) {
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  for (let i = 0; i < count; i++) mesh.setColorAt(i, new T.Color(palette[Math.floor(r() * palette.length)]))
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}
export function ambience(scene, real = false) {
  const r = rng(465),
    node = new T.Object3D()
  const leaves = flecks(
    maple(),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    10,
    [0xf16e1b, 0xffad19, 0xf9cc39, 0xeb5321],
    r,
  )
  const debris = flecks(
    real ? new T.ConeGeometry(0.62, 1, 4) : new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    28,
    real ? [0x9e542c, 0xce9453, 0xffdd9f, 0x6a3418] : [0xffbe63, 0xffe497, 0xe28235, 0xac5328],
    r,
  )
  const spark = paint(128, 128, (c) => {
    c.translate(64, 64)
    c.fillStyle = '#ffffdc'
    c.beginPath()
    c.moveTo(0, -64)
    for (let j = 0; j < 4; j++) {
      c.quadraticCurveTo(4, -4, 64, 0)
      c.rotate(PI / 2)
    }
    c.fill()
  })
  const glint = flecks(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: spark,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    12,
    [0xfffbce],
    r,
  )
  const flash = new T.Sprite(
    new T.SpriteMaterial({
      map: paint(256, 256, (c) => {
        const grad = c.createRadialGradient(128, 128, 1, 128, 128, 127)
        grad.addColorStop(0, '#ffffdc')
        grad.addColorStop(0.34, '#ffd744bc')
        grad.addColorStop(1, '#ff9e1100')
        c.fillStyle = grad
        c.fillRect(0, 0, 256, 256)
        c.translate(128, 128)
        for (let i = 0; i < 11; i++) {
          c.rotate(0.571)
          c.fillStyle = i % 2 ? '#fff8c8' : '#ffe445'
          c.beginPath()
          c.moveTo(-10, -25)
          c.lineTo(0, -58 - r() * 70)
          c.lineTo(10, -25)
          c.fill()
        }
      }),
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  flash.position.set(0, 1.76, 0.52)
  scene.add(leaves, debris, glint, flash)
  const seeds = Array.from({ length: 32 }, () => Array.from({ length: 7 }, () => r()))
  function set(mesh, i) {
    node.updateMatrix()
    mesh.setMatrixAt(i, node.matrix)
  }
  return (t, hit, w, h, still) => {
    leaves.visible = glint.visible = !still && !real
    if (!still) {
      for (let i = 0; i < leaves.count; i++) {
        const [a, b, c, d, e] = seeds[i]
        const pct = (i * 0.143 + t * (0.052 + 0.077 * a)) % 1
        const x = (i % 2 ? 1 : -1) * w * (0.303 + 0.219 * c + 0.074 * sin(t * 1.9 + 17 * a))
        const y = h * (0.54 - pct * 0.98) + 1.06 + 0.21 * sin(t * 2 + 5 * c)
        node.position.set(x, y, -1.46)
        node.rotation.set(0.85 * sin(t * 3 + a), 3 * b + t * 0.9, 0.5 + t * (1 + e * 3))
        node.scale.setScalar((0.087 + d * 0.166) * smooth(pct * 10) * smooth((1 - pct) * 10))
        set(leaves, i)
      }
      leaves.instanceMatrix.needsUpdate = true
      const tall = w / h <= 0.8
      for (let i = 0; i < glint.count; i++) {
        const [a, b, c, d, e] = seeds[i]
        const power = Math.max(0, cos(t * (1.8 + c * 3) + 10 * a)) ** 12
        const y = tall ? 0.513 + e * 0.042 : 0.468 + e * 0.072
        node.position.set(w * (d - 0.47) * 0.51, (0.5 - y) * h + 1.15, -1.18)
        node.rotation.set(-0.24, 0, 0)
        node.scale.set(0.137 * power, 0.18 * power, 1)
        set(glint, i)
      }
      glint.instanceMatrix.needsUpdate = true
    }
    flash.visible = hit >= 0 && hit < 0.14 && !still && !real
    if (flash.visible) {
      flash.scale.setScalar(0.76 + hit * 8)
      flash.material.opacity = 0.92 * (1 - hit / 0.14) ** 1.6
    }
    debris.visible = hit >= 0
    if (hit < 0) return
    for (let i = 0; i < debris.count; i++) {
      const [a, b, c, d, e, f] = seeds[i],
        u = clamp(hit / (0.185 + d * 0.125))
      const size = (0.042 + 0.122 * b) * (1 - smooth((u - 0.42) / 0.58))
      node.position.set(
        (i % 2 ? 1 : -1) * hit * (1.55 + 6.2 * a),
        1.68 + hit * (0.28 + c * 7) - 14 * hit * hit,
        0.09 + e * 0.32 + hit * (f * 6 - 2),
      )
      node.rotation.set(b * 5 + hit * 11, d * 4 + hit * 8, a * 5 - hit * 23)
      node.scale.set((real ? 0.17 : 0.32) * size, size, (real ? 0.16 : 0.4) * size)
      set(debris, i)
    }
    debris.instanceMatrix.needsUpdate = true
  }
}
