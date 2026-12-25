import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp, smooth } from './game.mjs'
import { log, paint, rng } from './timber.js'
import createFox from './fox.js'

const { sin, cos, PI } = Math
const add = (group, geometry, material, x, y, z) => {
  const o = new T.Mesh(geometry, material)
  o.position.set(x, y, z)
  group.add(o)
  return o
}
const sphere = new T.SphereGeometry(1, 14, 10)
function oval(group, material, x, y, z, a, b = a, c = a) {
  const o = add(group, sphere, material, x, y, z)
  o.scale.set(a, b, c)
  return o
}
const box = (g, m, x, y, z, w, h, l, r = 0.008) => add(g, new RoundedBoxGeometry(w, h, l, 1, r), m, x, y, z)
const finish = (color, shine = 0, map) =>
  new T.MeshStandardMaterial({
    color,
    roughness: 0.88 - 0.68 * shine,
    metalness: shine * 0.6,
    map: map || null,
  })
const arc = (g, m, d, y, radius, tube) => {
  const ring = add(g, new T.TorusGeometry(radius, tube, 7, 42, PI), m, 0, y, 0)
  ring.rotation.set(-PI / 2, 0, (-d * PI) / 2)
  return ring
}
const band = (g, m, d, y, h, radius = 0.398) =>
  add(g, new T.CylinderGeometry(radius, radius, h, 32, 1, true, d > 0 ? 0 : PI, PI), m, 0, y, 0)
function line(group, m, width, points) {
  const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  return add(group, new T.TubeGeometry(path, 3 * points.length, width, 5), m, 0, 0, 0)
}

// 表面の装飾も必ず半割り材の側に取り付け、割れ目に金具などを浮かせない。
function decorate(wood, fn, w = 1, h = 1) {
  for (let i = 0; i < 2; i++) {
    const half = wood.children[i]
    const form = new T.Group()
    form.add(...half.children)
    half.add(form)
    form.scale.set(w, h, w)
    fn(form, i ? 1 : -1)
  }
  return wood
}

function trunk(cedar, holy) {
  const straw = finish(0xeac16a),
    rope = finish(0x9e6020)
  const paper = finish(0xfffff3),
    crack = finish(0x391506)
  const cracks = []
  const tree = decorate(
    log(false, cedar),
    (form, d) => {
      if (holy) {
        // 丸太にしめ縄と紙垂を巻いた御神木。螺旋のより糸に沿って紙が前に下がる。
        form.children[0].material = cedar?.old || form.children[0].material
        for (let j = 0; j < 3; j++) {
          const points = []
          for (let n = 0; n <= 96; n++) {
            const theta = (n / 96) * PI,
              twist = 25 * theta + (j * 2 * PI) / 3
            const r = 0.406 + 0.017 * sin(twist)
            points.push([d * r * sin(theta), 0.737 + 0.041 * cos(twist) + 0.038 * sin(theta), r * cos(theta)])
          }
          line(form, j ? straw : rope, 0.025, points)
        }
        for (const a of [0.28, 0.89]) {
          const strip = new T.Group()
          form.add(strip)
          strip.position.set(d * 0.434 * sin(a), 0.675, 0.434 * cos(a))
          strip.rotation.set(-0.15, a * d, d * 0.09)
          for (let j = 0; j < 4; j++) {
            const fold = j % 2 ? 1 : -1
            box(strip, paper, 0, -j * 0.078, j * 0.012, 0.061, 0.139, 0.009, 0.002).rotation.z =
              fold * d * 0.67
          }
        }
      } else {
        const red = finish(0x951d14),
          brass = finish(0xe8892f, 0.44)
        for (const y of [0.123, 0.83]) {
          band(form, red, d, y, 0.111)
          for (const a of [0.23, 0.81, 1.36])
            oval(form, brass, d * 0.399 * sin(a), y, 0.399 * cos(a), 0.021, 0.025, 0.021)
        }
      }
      if (d > 0) return
      for (let i = 1; i < (holy ? 5 : 3); i++) {
        const cut = new T.Group()
        const reach = i / (holy ? 4 : 2)
        line(cut, crack, 0.009 + reach * 0.004, [
          [0, 1.006, -0.27],
          [0.017, 1.006, 0],
          [-0.014, 1.006, 0.346],
          [0.022, 0.951, 0.39],
          [-0.035, 0.92 - reach * 0.19, 0.394],
          [0.036, 0.9 - reach * 0.46, 0.391],
          [-0.04, 0.88 - reach * 0.69, 0.391],
        ])
        cut.visible = false
        cracks.push(cut)
        form.add(cut)
      }
    },
    holy ? 1.58 : 1.51,
    holy ? 1.085 : 1.025,
  )
  const animate = tree.userData.animate
  tree.userData.animate = (t, remaining) => {
    animate(t)
    cracks.forEach((mark, i) => (mark.visible = t < 0 && remaining === cracks.length - i))
  }
  return tree
}

function puzzle(cedar) {
  const brass = finish(0xffb12b, 0.65),
    bronze = finish(0x58281a, 0.47)
  return decorate(log(false, cedar), (form, d) => {
    const timber = cedar?.split || form.children[0].material
    const top = form.children[1].material
    form.clear()
    for (let j = 0; j < 2; j++) {
      const plank = box(form, timber, d * (0.1 + j * 0.198), 0.475, 0, 0.198, 0.938, 0.687, 0.012)
      if (j) plank.rotation.y = PI
    }
    box(form, top, d * 0.2, 0.945, 0, 0.399, 0.029, 0.687)
    for (const y of [0.127, 0.84]) {
      box(form, bronze, d * 0.201, y, 0, 0.401, 0.109, 0.72)
      box(form, brass, d * 0.201, y, 0, 0.402, 0.051, 0.728)
      for (const x of [0.071, 0.332]) oval(form, bronze, d * x, y, 0.362, 0.024)
    }
    // 錠前の中央に開錠用の切り欠き。
    box(form, bronze, d * 0.107, 0.47, 0.358, 0.212, 0.35, 0.063, 0.018)
    box(form, brass, d * 0.092, 0.47, 0.397, 0.184, 0.294, 0.036, 0.011)
    box(form, bronze, d * 0.017, 0.44, 0.419, 0.034, 0.11, 0.009, 0.003)
    add(form, new T.CircleGeometry(0.059, 16, d < 0 ? PI / 2 : -PI / 2, PI), bronze, 0, 0.51, 0.423)
    line(form, brass, 0.025, [
      [d * 0.114, 0.595, 0.37],
      [d * 0.107, 0.701, 0.37],
      [d * 0.067, 0.736, 0.37],
      [0, 0.749, 0.37],
    ])
  })
}

function russian(cedar) {
  const cinnabar = finish(0xcd321d, 0.21),
    cream = finish(0xffe3a1),
    ink = finish(0x183f43, 0.15)
  return decorate(
    log(false, cedar),
    (form, d) => {
      for (const [y, h, m] of [
        [0.17, 0.184, cinnabar],
        [0.81, 0.16, cinnabar],
        [0.49, 0.201, ink],
      ]) {
        band(form, m, d, y, h)
        for (const q of [-1, 1]) arc(form, cream, d, y + q * h * 0.49, 0.396, 0.011)
      }
      for (let j = 0; j < 6; j++) {
        const a = ((j + 0.5) / 6) * PI * d
        box(form, cream, sin(a) * 0.399, 0.49, cos(a) * 0.399, 0.078, 0.078, 0.019).rotation.set(
          0,
          a,
          PI / 4,
          'YXZ',
        )
      }
      for (let i = 0; i < 3; i++) arc(form, i % 2 ? ink : cinnabar, d, 1.003, 0.28 - 0.085 * i, 0.015)
    },
    1.07,
  )
}

function bullion(cedar) {
  const honey = finish(0xffb300, 0.83),
    highlight = finish(0xffea7a, 0.82)
  honey.emissive.setHex(0x743600)
  highlight.emissive.setHex(0x8c610c)
  return decorate(log(false, cedar), (form, d) => {
    const outer = form.children[0]
    const gleam = honey.clone()
    gleam.bumpMap = outer.material.map
    gleam.bumpScale = 0.03
    outer.material = gleam
    for (const c of form.children.slice(1)) c.material = highlight
    for (const y of [0.115, 0.88]) arc(form, highlight, d, y, 0.379, 0.024)
    for (let i = 0; i < 3; i++) {
      const a = ((i + 0.55) * d * PI) / 6
      const jewel = new T.OctahedronGeometry(i === 0 ? 0.084 : 0.061)
      add(form, jewel, highlight, sin(a) * 0.381, 0.51, cos(a) * 0.381).scale.y = 2.51
    }
  })
}

function foxTarget() {
  const model = createFox()
  const root = new T.Group()
  model.root.scale.setScalar(0.5)
  root.add(model.root)
  root.userData.animate = (t, remaining, time = 1.35, alarm = 0) => model.update(time, 0, 0, alarm)
  return root
}

function bearSuit(original) {
  // 顔・お腹・足の年輪を残し、フードと服で判別を迷わせる。
  const doll = original.clone()
  const teal = finish(0x31887a),
    pale = finish(0x9fe0b2),
    red = finish(0xeb5921)
  for (let i = 0; i < 2; i++) {
    const d = i ? 1 : -1
    const body = doll.children[i].children[0]
    const hood = new T.SphereGeometry(1, 18, 14, (d * PI) / 2, PI)
    add(body, hood, teal, 0, 0.79, -0.119).scale.set(0.421, 0.365, 0.35)
    line(body, pale, 0.03, [
      [0, 1.086, 0.097],
      [d * 0.258, 1.016, 0.106],
      [d * 0.371, 0.81, 0.09],
      [d * 0.327, 0.613, 0.121],
      [d * 0.222, 0.504, 0.148],
    ])
    oval(body, teal, d * 0.331, 0.343, 0.007, 0.142, 0.162, 0.15).rotation.z = d * 0.23
    oval(body, pale, d * 0.371, 0.238, 0.048, 0.144, 0.044, 0.15).rotation.z = d * 0.23
    oval(body, red, d * 0.273, 1.084, -0.084, 0.096, 0.108, 0.081)
  }
  doll.userData.animate = (t) => {
    original.userData.animate(t)
    doll.children.forEach((part, i) => {
      const source = original.children[i]
      part.visible = source.visible
      part.position.copy(source.position)
      part.rotation.copy(source.rotation)
      part.scale.copy(source.scale)
    })
  }
  return doll
}

function logDoll(cedar) {
  const random = rng(43888)
  const textile = paint(256, 256, (c) => {
    c.fillStyle = '#b86536'
    c.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 64; j++) {
      c.fillStyle = j % 2 ? '#e8a45e58' : '#76402241'
      c.fillRect(j * 4, 0, 2, 256)
    }
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = i % 2 ? '#43211243' : '#ffd57650'
      c.fillRect(random() * 256, random() * 256, 0.8, 1 + random() * 4)
    }
  })
  const cloth = finish(0xffffff, 0, textile)
  if (cedar) {
    cloth.bumpMap = textile
    cloth.bumpScale = 0.056
  }
  const ink = finish(0x341d19, 0.45),
    thread = finish(0xffedbc),
    pink = finish(0xfc8458)
  const cotton = finish(0xfffaf1),
    stuffing = []
  const doll = decorate(log(false, cedar), (form, d) => {
    for (const child of form.children) child.material = cloth
    form.children[3].material = cotton
    oval(form, ink, d * 0.151, 0.626, 0.348, 0.067, 0.067, 0.038)
    oval(form, thread, d * 0.151 - 0.008, 0.646, 0.386, 0.014)
    oval(form, pink, d * 0.218, 0.521, 0.302, 0.066, 0.034, 0.027).rotation.y = d * 0.64
    line(form, ink, 0.012, [
      [0, 0.497, 0.384],
      [d * 0.051, 0.509, 0.382],
      [d * 0.079, 0.539, 0.375],
    ])
    for (const y of [0.104, 0.92]) {
      arc(form, ink, d, y, 0.378, 0.008)
      for (let j = 0; j < 9; j++) {
        const a = ((j + 0.5) * d * PI) / 18
        box(form, thread, 0.385 * sin(a), y, 0.385 * cos(a), 0.015, 0.058, 0.013).rotation.set(
          0,
          a,
          -0.31,
          'YXZ',
        )
      }
    }
    const fiber = new T.Group()
    form.add(fiber)
    for (let i = 0; i < 11; i++)
      oval(fiber, cotton, 0, 0.05 + i * 0.09, (random() - 0.5) * 0.33, 0.086, 0.118, 0.16)
    stuffing.push(fiber)
  })
  doll.userData.animate = (t) => {
    const f = clamp(t / 0.54),
      bounce = clamp((t - 0.54) / 0.21)
    doll.children.forEach((half, i) => {
      const d = i ? 1 : -1
      half.visible = true
      half.position.set(
        d * (0.8 * f + 0.07 * bounce),
        -0.77 * f * f + 1.87 * f * (1 - f) + 0.09 * sin(bounce * PI),
        1.08 * f,
      )
      half.rotation.set(0.13 * f, 0.41 * f * d, -1.47 * d * f)
      stuffing[i].visible = t > 0
      stuffing[i].scale.x = smooth(t / 0.06)
    })
  }
  return doll
}

export function specialStock(stock, cedar) {
  return {
    giant: trunk(cedar, false),
    sacred: trunk(cedar, true),
    crate: puzzle(cedar),
    nested: russian(cedar),
    gold: bullion(cedar),
    costume: bearSuit(stock.woodBear),
    fake: logDoll(cedar),
    fox: foxTarget(),
  }
}
