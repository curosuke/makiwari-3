import * as T from 'three'
import { loadWood } from './natural.js'
import { createStage } from './world.js'
import { billet, texture } from './pile.js'
import { isWood } from './game.mjs'

export async function bake(real = false) {
  const cedar = real ? await loadWood() : undefined,
    pitch = real ? 5.5 : 3.2
  const surface = () => document.createElement('canvas')
  const canvas = surface()
  const { world, camera, floor, r, man, fox, base, stock, finish } = createStage(canvas, undefined, cedar)
  const scratch = surface()
  const c = scratch.getContext('2d', { willReadFrequently: true })
  const frames = []
  function select(target, ground = false) {
    for (const ob of world.children) ob.visible = ob.isLight || ob === target || (ob === floor && ground)
  }
  // 真下に投影した原点からの距離を残し、絵の余白だけを切り詰める。
  function snap(name, unit, cx = 0, cy = 0, w = 4, h = 4) {
    const W = Math.round(w * unit),
      H = Math.round(h * unit)
    if (canvas.width !== W || canvas.height !== H) {
      r.setSize(W, H, false)
      scratch.width = W
      scratch.height = H
    }
    Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
    camera.updateProjectionMatrix()
    const focus = (cy * Math.hypot(13, pitch)) / 13
    camera.position.set(cx, focus + pitch, 13)
    camera.lookAt(cx, focus, 0)
    r.render(world, camera)
    c.clearRect(0, 0, W, H)
    c.drawImage(canvas, 0, 0)
    const rgba = c.getImageData(0, 0, W, H).data
    let l = W,
      rgt = -1,
      t = H,
      b = -1
    for (let y = 0, off = 3; y < H; y++)
      for (let x = 0; x < W; x++, off += 4) {
        if (rgba[off] < 2) continue
        if (x < l) l = x
        if (x > rgt) rgt = x
        if (y < t) t = y
        if (y > b) b = y
      }
    if (l > rgt || l === 0 || rgt === W - 1 || t === 0 || (b === H - 1 && !name.startsWith('axe')))
      throw Error('枠外 ' + [name, l, t, rgt, b, W, H])
    const a = rgt - l + 1,
      d = b - t + 1
    frames.push({
      name,
      a,
      d,
      unit,
      x: cx + (l + a / 2 - W / 2) / unit,
      y: cy - (t + d / 2 - H / 2) / unit,
      data: c.getImageData(l, t, a, d),
    })
  }
  select(base, true)
  snap('base', real ? 344 : 220, real ? 0.55 : 0.15, 0.4, real ? 3.8 : 3, real ? 2.3 : 2)
  if (real) {
    select(man.root)
    for (let i = 0; i <= 20; i++) {
      man.update(0, i / 20)
      snap('axe' + i, i === 0 ? 225 : 148, 1.7, -0.5, 5.2, 8.0)
    }
  } else {
    select(man.root)
    const manFrame = (name) => snap(name, 146, -1, 1.35, 4, 3.6)
    man.update(1.07)
    manFrame('blink')
    man.update(1.7, 0, 0, 1)
    manFrame('alarm')
    man.update(1.7, 0, 0.85)
    manFrame('cheer')
    for (let i = 0; i <= 15; i++) {
      man.update(1.7, i / 15)
      manFrame('axe' + i)
    }
    select(fox.root)
    const foxFrame = (name) => snap(name, 146, 2.2, 1.2, 4.8, 3.4)
    fox.update(3.67)
    foxFrame('wink')
    fox.update(1.7, 0, 0, 1)
    foxFrame('shock')
    for (let i = 1; i <= 4; i++) {
      fox.update(1.7, 0, i / 4)
      foxFrame('happy' + i)
    }
    for (let i = 0; i <= 10; i++) {
      fox.update(1.7, i / 10, 0, 0, Math.min(1, i / 3))
      foxFrame('reach' + i)
    }
  }
  const pile = new T.Mesh(
    billet(),
    new T.MeshLambertMaterial({ map: finish?.pileMap || texture(), vertexColors: true }),
  )
  world.add(pile)
  select(pile)
  pile.scale.set(0.14, 0.14, 0.7)
  for (let side of [-1, 1]) {
    pile.rotation.set(0, -side * 0.147, Math.PI, 'YXZ')
    snap('pile' + side, 370, 0, 0.08, 0.8, 0.9)
  }
  for (const [kind, item] of Object.entries(stock)) {
    select(item)
    item.userData.animate(-1)
    snap(kind, real ? 343 : 258, 0, 0.51, 1.7, 1.6)
    // 左右の割れ片を別々に記録。再生時に移動量をフレーム間補間できる。
    const wood = isWood(kind)
    const count = wood ? 10 : 16
    for (let i = 0; i <= count; i++) {
      item.userData.animate(((wood ? 0.252 : 0.75) * i) / count)
      for (let j = 0; j < 2; j++) {
        item.children.forEach((ob, k) => (ob.visible = j === k))
        snap(kind + '_' + j + '_' + i, real ? 147 : 118, (j ? 1 : -1) * (wood ? 1.6 : 0.84), 0.05, 5.2, 4.6)
      }
    }
  }
  const sheet = surface(),
    rects = {}
  sheet.width = real ? 4050 : 3712
  let x = 2,
    y = 2,
    bottom = 0
  frames.sort((p, q) => q.d - p.d)
  for (const f of frames) {
    if (x + f.a + 2 > sheet.width) {
      x = 2
      y = bottom + 4
    }
    rects[f.name] = [x, y, f.a, f.d, f.x, f.y, f.unit]
    x += f.a + 4
    bottom = Math.max(bottom, y + f.d)
  }
  sheet.height = bottom + 2
  console.log(sheet.width + ' × ' + sheet.height)
  const atlas = sheet.getContext('2d')
  for (const f of frames) {
    const [x, y] = rects[f.name]
    atlas.putImageData(f.data, x, y)
  }
  return { sheet: sheet.toDataURL('image/webp', 0.92), rects }
}
