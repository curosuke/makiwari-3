import * as T from 'three'
import createFox from './fox.js'
import createWoodsman from './woodsman.js'
import { clamp, smooth } from './game.mjs'
import { stump, log, shadow } from './timber.js'
import { bird } from './plush.js'
import { bear } from './bear.js'
import { ambience } from './effects.js'
import { particles } from './particles.js'
import createPile from './pile.js'

export default function createScene(canvas) {
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  const world = new T.Scene(),
    camera = new T.OrthographicCamera(-5, 5, 3, -3, 0.1, 55)
  const key = new T.DirectionalLight(0xffeed0, 2.24)
  key.position.set(-4, 7, 3.5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -4.4, right: 4.4, top: 4.5, bottom: -3.2, near: 0.1, far: 18 })
  key.shadow.camera.updateProjectionMatrix()
  Object.assign(key.shadow, { normalBias: 0.018, bias: -0.00024, radius: 2.5, intensity: 0.67 })
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFSoftShadowMap
  const rim = new T.DirectionalLight(0xffe2ab, 1.63)
  rim.position.set(2, 4, -4)
  world.add(new T.HemisphereLight(0xfffaf4, 0xffd1c3, 1.72), key, rim)
  const fox = createFox(),
    man = createWoodsman()
  fox.root.position.set(1.87, 0, -0.18)
  man.root.position.set(-1.85, 0, 0)
  const base = stump()
  world.add(man.root, fox.root, base)
  const stock = {
    log: log(false),
    fork: log(true),
    blue: bird('blue'),
    chick: bird('chick'),
    owl: bird('owl'),
    woodBird: bird('woodBird'),
    bear: bear(),
    woodBear: bear(true),
  }
  for (const v of Object.values(stock)) world.add(v)
  world.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true
  })
  const floor = new T.Mesh(
    new T.PlaneGeometry(11, 7),
    new T.ShadowMaterial({ color: 0x581e0c, opacity: 0.32, depthWrite: false }),
  )
  floor.receiveShadow = true
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.008
  world.add(floor)
  const shade = shadow(0, 0.828, 0, 0.62, 0.58, 0.52)
  world.add(
    shade,
    shadow(0, 0, 0, 1.52, 1.24, 0.86),
    shadow(1.97, 0, -0.19, 1.24, 0.76, 0.61),
    shadow(-1.82, 0, 0, 1.31, 0.77, 0.58),
  )
  const air = ambience(world),
    dust = particles(world),
    stack = createPile(world)
  for (const d of [-1, 1])
    world.add(
      shadow(-1.85 + d * 0.315, 0.01, 0.09, 0.48, 0.54, 0.84),
      shadow(1.87 + d * 0.236, 0.01, -0.094, 0.32, 0.36, 0.74),
    )
  world.add(shadow(2.65, 0, -0.46, 0.99, 0.68, 0.38))
  let width,
    height,
    res,
    scale = 1,
    slow = 0
  // 初回のシェーダー生成には反応せず、時間がかかる描画が続く場合だけ解像度を調整。
  function measure(delta) {
    if (delta < 5 || scale <= 0.55) return
    if (delta > 42) slow++
    else if (delta < 30) slow = Math.max(0, slow - 1)
    if (slow >= 12) {
      slow = 0
      scale = scale === 1 ? 0.75 : 0.55
      if (scale < 0.7) {
        key.shadow.mapSize.set(512, 512)
        key.shadow.map?.dispose()
        key.shadow.map = null
      }
      resize()
    }
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    res = scale * Math.min(devicePixelRatio, 2, Math.sqrt(3100000 / w / h))
    r.setPixelRatio(res)
    r.setSize(w, h, false)
    height = Math.max(6.05, (7.07 * h) / w)
    width = (height * w) / h
    Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
    camera.updateProjectionMatrix()
  }
  resize()

  // 遊び方にゲーム中と同じ立体と照明で見本を描く。
  function portrait(kind) {
    const saved = world.children.map((o) => o.visible)
    for (const v of world.children) v.visible = v.isLight || v === stock[kind]
    const sample = stock[kind]
    sample.userData.animate(-1)
    sample.position.set(0, 0, 0)
    sample.rotation.set(0, 0, 0)
    sample.scale.setScalar(1)
    const cam = new T.OrthographicCamera(-0.63, 0.63, 0.63, -0.63, 0.1, 10)
    cam.position.set(0, 1.04, 3)
    cam.lookAt(0, 0.526, 0)
    r.setPixelRatio(1)
    r.setSize(320, 320, false)
    r.render(world, cam)
    const url = canvas.toDataURL()
    world.children.forEach((o, i) => (o.visible = saved[i]))
    resize()
    return url
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(g, t) {
    const p = g.phase,
      a = g.age,
      feeding = p === 'feed',
      judging = p === 'judge',
      hit = p === 'hit',
      swing = p === 'swing' || p === 'oops',
      flying = p === 'fly',
      failed = p === 'miss' || p === 'result'
    const tear = failed && g.miss === 'plush' ? (p === 'miss' ? a / 1000 : 1.15) : -1
    const party = p === 'festival' ? a / 1000 : -1
    const reach = feeding
      ? smooth(a / 190)
      : judging
        ? 1 - smooth(a / 163)
        : swing
          ? 1 - smooth(((p === 'oops' ? g.wrongTime : g.times.at(-1)) || 0) / 163 + a / 106)
          : 0
    const lift = feeding ? 1 - smooth(a / 190) : 0
    const phase = hit ? a : tear >= 0 ? tear * 1000 : -1
    const s = swing
      ? 0.51 * (a / 95) ** 1.85
      : phase < 0
        ? 0
        : phase < 37
          ? 0.51 + 0.49 * smooth(phase / 37)
          : 1 - smooth((phase - 50) / (hit ? 260 : 548))
    const joy = hit
      ? Math.sin(Math.PI * clamp(a / 310))
      : flying
        ? Math.sin(Math.PI * clamp(a / 360))
        : party >= 0
          ? 0.8 * smooth(a / 270) * (1 - smooth((a - 2050) / 600))
          : 0
    const alarm = failed ? (p === 'result' ? 0.36 : smooth(a / 90) * (1 - 0.64 * smooth((a - 440) / 280))) : 0
    man.update(t, s, joy, alarm)
    fox.update(t, reach, joy, alarm, feeding ? smooth(a / 72) : reach)
    const focus = 1.39 + 0.3 * smooth((height - 7.7) / 2.5)
    const shake = (hit || tear >= 0) && !reduced.matches ? 0.048 * Math.sin(a / 16) * Math.exp(-a / 74) : 0
    camera.position.set(shake * 0.52, focus + 3.2 + shake, 13)
    camera.lookAt(shake * 0.52, focus + shake, 0)
    for (const [k, ob] of Object.entries(stock)) ob.visible = k === g.kind && p !== 'ready' && party < 0
    const item = stock[g.kind]
    const exit = flying ? smooth(a / 360) : 0
    item.position.set(
      0.92 * lift + 1.37 * exit,
      0.82 + 0.16 * Math.sin(Math.PI * lift) + 0.96 * Math.sin(exit * Math.PI),
      0.34 * lift - 1.6 * exit,
    )
    item.scale.setScalar(feeding ? smooth(a / 78) : 1 - smooth((exit - 0.44) / 0.56))
    if (g.kind !== 'log' && g.kind !== 'fork')
      item.scale.multiplyScalar(1 + 0.115 * smooth((height - 7.6) / 4) * (1 - smooth(Math.max(0, tear) * 2)))
    item.rotation.z = lift * -0.12 - 1.4 * exit
    shade.visible = item.visible && !hit && tear < 0
    shade.material.opacity = (1 - lift) * 0.52 * (1 - clamp(exit * 4))
    item.userData.animate(hit ? a / 1000 : tear)
    air(t, hit ? a / 1000 : -1, width, height, reduced.matches)
    dust(tear, party, width, height, reduced.matches)
    const clear = p !== 'title' && g.score && g.score % 100 === 0 && !hit && (party < 0 || party > 2.61)
    stack(clear ? 0 : g.score, hit ? a / 1000 : -1, width, height, smooth((party - 2.08) / 0.53))
    r.render(world, camera)
  }
  function printScene(context, score) {
    r.setPixelRatio(1)
    r.setSize(1440, 810, false)
    height = 6.05
    width = (height * 16) / 9
    Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
    camera.updateProjectionMatrix()
    try {
      draw({ phase: 'title', kind: 'log', age: 0, score, times: [] }, 1.82)
      context.drawImage(canvas, 0, 0)
    } finally {
      resize()
    }
  }
  return { draw, resize, portrait, printScene, measure, stats: () => ({ ...r.info.render }) }
}
