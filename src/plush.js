import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, rng } from './timber.js'
import { clamp, smooth } from './game.mjs'
const { PI, sin, cos } = Math
let fabric, pine, woodEnd
function materials() {
  if (fabric) return
  const rand = rng(71)
  woodEnd = new T.MeshLambertMaterial({
    map: paint(256, 256, (c) => {
      c.fillStyle = '#ffcc70'
      c.fillRect(0, 0, 256, 256)
      for (let j = 0; j < 6; j++) {
        c.lineWidth = j === 5 ? 18 : 6
        c.strokeStyle = j === 5 ? '#8e3a11' : '#c87a32'
        c.beginPath()
        c.ellipse(118 + j * 2, 123, 14 + 22 * j, 11 + 22 * j, 0.23, 0, 2 * PI)
        c.stroke()
      }
    }),
  })
  fabric = new T.MeshLambertMaterial({
    vertexColors: true,
    map: paint(256, 256, (c) => {
      c.fillStyle = '#eee9e4'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 15500; i++) {
        c.fillStyle = i % 2 ? '#fffefd95' : '#7849274b'
        c.fillRect(256 * rand(), 256 * rand(), 1.35, 3.5)
      }
    }),
  })
  pine = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.64,
    map: paint(512, 256, (c) => {
      c.fillStyle = '#dc8432'
      c.fillRect(0, 0, 512, 256)
      for (let i = 0; i < 120; i++) {
        const a = rand() * 512,
          l = 1 + rand() * 7
        c.beginPath()
        for (let j = 0; j <= 256; j += 4) c.lineTo(a + l * sin(j * 0.044 + a) + 9 * sin(j * 0.02), j)
        c.lineWidth = 1 + rand() * 4
        c.strokeStyle = i % 2 ? '#78310b74' : '#ffe39178'
        c.stroke()
      }
    }),
  })
}
function colored(geo, tint) {
  const arr = new Float32Array(geo.attributes.position.count * 3),
    c = new T.Color(tint)
  for (let i = 0; i < arr.length; i += 3) c.toArray(arr, i)
  geo.setAttribute('color', new T.BufferAttribute(arr, 3))
  return geo
}
// 軸を通る球は分割したメッシュにする。布と木彫りは同じ型から作る。
export function bird(type) {
  materials()
  const wooden = type === 'woodBird',
    brown = type === 'owl' || wooden,
    chick = type === 'chick'
  const group = new T.Group()
  const body = wooden ? 0xfffdf0 : brown ? 0xb6652b : chick ? 0xffc528 : 0x2698e6
  const wing = wooden ? 0xccac8d : brown ? 0x824321 : chick ? 0xf5990f : 0x17539b
  const bib = wooden ? 0xffefcd : 0xfff2d7
  const halves = [-1, 1].map((d) => {
    const part = new T.Group(),
      pieces = [],
      inside = []
    const piece = (color, x, y, z, w, h, b, roll = 0, tilt = 0) => {
      const geo =
        x === 0
          ? new T.SphereGeometry(1, 18, 18, d === 1 ? PI / 2 : -PI / 2, PI)
          : new T.SphereGeometry(1, 16, 12)
      geo
        .scale(w, h, b)
        .rotateX(tilt)
        .rotateZ(roll * d)
        .translate(x * d, y, z)
      pieces.push(colored(geo, color))
    }
    piece(body, 0, 0.504, 0, 0.447, 0.465, 0.395)
    piece(bib, 0, 0.337, 0.224, 0.338, 0.275, 0.177)
    piece(wing, 0.42, 0.388, 0, 0.115, 0.21, 0.165, 0.25)
    piece(body, 0.432, 0.457, 0.018, 0.107, 0.143, 0.148, 0.21)
    piece(bib, 0.168, 0.567, 0.277, 0.184, 0.196, 0.129)
    if (brown) {
      piece(wing, 0.275, 0.843, 0, 0.122, 0.244, 0.133, -0.57)
      piece(body, 0.274, 0.841, 0.015, 0.114, 0.197, 0.151, -0.57)
    } else piece(body, 0.068, 0.943, -0.037, 0.066, 0.155, 0.07, -0.42, -0.43)
    const glass = wooden ? 0x76452b : 0x251421
    piece(glass, 0.161, 0.551, 0.398, 0.078, 0.091, 0.034)
    if (!wooden) {
      piece(0xffffff, 0.139, 0.586, 0.429, 0.022, 0.024, 0.007)
      piece(0xba856d, 0.184, 0.519, 0.429, 0.015, 0.011, 0.006)
      piece(0xff886e, 0.265, 0.434, 0.341, 0.062, 0.036, 0.023)
      // 小さな布タグ、背中とお腹の縫い目
      if (d === 1) piece(0xff3829, 0.43, 0.216, 0.047, 0.075, 0.048, 0.018, 0.29)
      for (let j = 0; j < 10; j++) {
        const a = -1.05 + j * 0.22
        piece(0x743f27, 0.014, 0.51 + 0.47 * sin(a), 0.399 * cos(a), 0.008, 0.021, 0.009, 0, -a)
      }
      for (let j = 0; j < 8; j++) {
        const a = -1.17 + j * 0.24
        piece(0x8a5547, 0.011, 0.344 + 0.269 * sin(a), 0.226 + 0.18 * cos(a), 0.008, 0.018, 0.009, 0, -a)
      }
    }
    piece(wooden ? wing : 0xf57910, 0, 0.43, 0.431, 0.112, 0.067, 0.092)
    for (let i = -1; i <= 1; i++)
      piece(wooden ? wing : 0xed7824, 0.176 + 0.062 * i, 0.061, 0.145, 0.055, 0.061, 0.126)
    const outer = new T.Mesh(mergeGeometries(pieces), wooden ? pine : fabric)
    part.add(outer)
    if (wooden) {
      const front = new T.SphereGeometry(1, 18, 12, d === 1 ? PI / 2 : -PI / 2, PI)
      const uv = front.getAttribute('uv'),
        at = front.getAttribute('position')
      for (let j = 0; j < at.count; j++) uv.setXY(j, 0.5 + 0.5 * at.getX(j), 0.5 + 0.5 * at.getY(j))
      front.scale(0.147, 0.141, 0.043).rotateX(-0.15).translate(0, 0.249, 0.39)
      part.add(new T.Mesh(front, woodEnd))
    }
    const center = new T.CircleGeometry(1, 40)
      .rotateY((-d * PI) / 2)
      .scale(1, 0.455, 0.39)
      .translate(0, 0.51, 0)
    inside.push(colored(center, 0xffefc9))
    if (!wooden)
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4
        inside.push(
          colored(
            new T.SphereGeometry(1, 10, 8)
              .scale(0.12, 0.138, 0.131)
              .translate(-0.018 * d, 0.51 + 0.309 * sin(a), 0.242 * cos(a)),
            0xfffbe8,
          ),
        )
      }
    const fill = new T.Mesh(mergeGeometries(inside), wooden ? pine : fabric)
    fill.visible = false
    part.add(fill)
    group.add(part)
    for (const geo of [...pieces, ...inside]) geo.dispose()
    return { part, fill, d }
  })
  group.userData.animate = (t) => {
    const u = clamp(t / (wooden ? 0.31 : 0.57))
    for (const { part, fill, d } of halves) {
      fill.visible = t > 0
      const bounce = Math.max(0, 1 - (t - 0.57) * 6)
      part.position.set(
        d * (wooden ? 2.9 * u * u + 0.76 * u : 1.24 * (1 - (1 - u) ** 2)),
        (wooden ? 0.33 : 0.43) * sin(u * PI) -
          u * u * (wooden ? 1.06 : 0.73) +
          (u === 1 ? 0.066 * bounce * Math.abs(sin((t - 0.57) * 25)) : 0),
        u * 1.43,
      )
      part.rotation.set(0.22 * u, -d * 1.37 * u, -d * (wooden ? 2.68 : 1.52) * u)
      part.visible = !wooden || t < 0.253
      part.scale.setScalar(wooden ? 1 - smooth((u - 0.63) / 0.37) : 1)
    }
  }
  return group
}
