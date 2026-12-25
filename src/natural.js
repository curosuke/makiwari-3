import * as T from 'three'
import cedarURL from '../assets/cedar.webp'
import { paint, rng } from './timber.js'

export async function loadWood() {
  const source = new Image()
  source.src = cedarURL
  await source.decode()
  return source
}

// 樹皮・木口・割り面・節のある樹皮を同じ照明で使う。
export function woodFinish(source) {
  const tile = (col, row, w = 512, h = w) =>
    paint(w, h, (c) => {
      const d = source.naturalWidth / 2
      c.drawImage(source, col * d + 5, row * d + 5, d - 10, d - 10, 0, 0, w, h)
    })
  const bark = tile(0, 0),
    cut = tile(1, 0),
    grain = tile(0, 1),
    knot = tile(1, 1)
  bark.wrapS = knot.wrapS = T.RepeatWrapping
  bark.repeat.x = 4
  knot.repeat.x = 2
  function timber(map, relief, color = 0xffffff) {
    return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: relief, color, roughness: 0.89 })
  }
  const billet = paint(512, 512, (c) => {
    c.drawImage(bark.image, 0, 0, 254, 512)
    c.filter = 'brightness(1.38) saturate(0.78)'
    c.drawImage(cut.image, 256, 0, 256, 256)
    c.filter = 'none'
    c.drawImage(grain.image, 256, 256, 256, 256)
  })
  return {
    old: timber(bark, 0.08, 0xd5cdca),
    new: timber(knot, 0.06),
    top: timber(cut, 0.018, 0xd2c3ae),
    honey: timber(cut, 0.016),
    split: timber(grain, 0.055),
    pileMap: billet,
    grain,
    cut,
  }
}

export function sunlight(world, key, rim, sky) {
  key.position.set(-5.7, 6.1, -2.35)
  key.intensity = 3.3
  key.color.set(0xffdfa8)
  Object.assign(key.shadow, { normalBias: 0.008, bias: -0.00012, intensity: 0.86 })
  Object.assign(key.shadow.camera, { left: -3.1, right: 3.1, top: 3.2, bottom: -2.8 })
  key.shadow.camera.updateProjectionMatrix()
  rim.position.set(-1.3, 2, 4)
  rim.color.set(0xfff5e8)
  rim.intensity = 1.35
  sky.color.set(0xd2e2fc)
  sky.groundColor.set(0xc49973)
  sky.intensity = 1.2
  // 天空と林の反射。上の空、奥の木立、手前の地面で鋼の明暗を分ける。
  const environment = paint(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    for (const [loc, tint] of [
      [0, '#85b0d5'],
      [0.34, '#fcf6e5'],
      [0.49, '#ffefc0'],
      [0.52, '#695032'],
      [0.98, '#301e10'],
    ])
      g.addColorStop(loc, tint)
    c.fillStyle = g
    c.fillRect(0, 0, 512, 256)
    const random = rng(402)
    for (let i = 0; i < 105; i++) {
      const y = 43 + random() * 92
      c.fillStyle = i % 2 ? '#473e2ae0' : '#221b14de'
      c.fillRect(random() * 512, y, random() * 15, 141 - y)
    }
    c.fillStyle = '#ffeed5'
    c.fillRect(318, 45, 50, 66)
  })
  environment.mapping = T.EquirectangularReflectionMapping
  world.environment = environment
  world.environmentIntensity = 0.68
}

// 制作済みの木彫りと布の型は維持して、木肌と布地に凹凸を加える。
export function finishToys(stock, material) {
  const fabric = paint(256, 256, (c) => {
    const random = rng(790)
    c.fillStyle = '#dfd7cb'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 25000; i++) {
      c.fillStyle = i % 2 ? '#fffdf5aa' : '#785e4950'
      c.fillRect(random() * 256, random() * 256, 0.8, 1 + random() * 3)
    }
  })
  for (const [kind, model] of Object.entries(stock)) {
    if (kind === 'fork' || kind === 'log') continue
    const carving = kind.startsWith('wood')
    const mapCache = new Map()
    model.traverse((o) => {
      if (!o.isMesh) return
      const old = o.material
      // 木彫りの目は前面の木目を連続させ、球の頂点で木目が集中するのを防ぐ。
      if (kind === 'woodBird' && old.vertexColors) {
        const { uv, position } = o.geometry.attributes
        for (let i = 0; i < position.count; i++) {
          const x = position.getX(i),
            y = position.getY(i),
            z = position.getZ(i)
          uv.setXY(i, 0.5 + 0.75 * x + 0.075 * z, 0.08 + 0.8 * y - 0.06 * z)
        }
        uv.needsUpdate = true
      }
      if (!mapCache.has(old)) {
        let map = old.map
        if (kind === 'woodBear' || kind === 'bear') {
          map = paint(1024, 1024, (c) => {
            c.drawImage(old.map.image, 0, 0)
            c.drawImage(material.grain.image, 512, 0, 512, 512)
            c.drawImage(material.cut.image, 0, 512, 512, 512)
            c.drawImage(fabric.image, 0, 0, 512, 512)
          })
        } else if (carving) map = old.vertexColors ? material.grain : material.cut
        else map = fabric
        mapCache.set(
          old,
          new T.MeshStandardMaterial({
            vertexColors: old.vertexColors,
            map,
            bumpMap: map,
            bumpScale: carving ? 0.027 : 0.052,
            flatShading: !!old.flatShading,
            roughness: carving ? 0.69 : 0.98,
            color: carving ? 0xffe1c1 : 0xfff9ef,
          }),
        )
      }
      o.material = mapCache.get(old)
    })
  }
}
