// 湖畔の景色。建物や遠景を描き直すのは季節・発展段階・画面サイズが変わった時だけ。
const { PI, sin, cos, min, max, floor } = Math
const tau = 2 * PI
const wave = (n) => {
  const f = sin(137.48 * n + 0.183) * 27493.453
  return f - floor(f)
}
const clamp = (v) => max(0, min(1, v))

function rect(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function oval(c, color, x, y, w, h = w, a = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, a, 0, tau)
  c.fill()
}
function line(c, color, size, ...xy) {
  c.strokeStyle = color
  c.lineWidth = size
  c.beginPath()
  c.moveTo(xy[0], xy[1])
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
  c.stroke()
}
function shape(c, color, ...xy) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(xy[0], xy[1])
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
  c.closePath()
  c.fill()
}
function fade(c, start, end, ...colors) {
  const g = c.createLinearGradient(0, start, 0, end)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
function glow(c, color, x, y, r) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  rect(c, g, x - r, y - r, 2 * r, 2 * r)
}
function place(c, x, y, s) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
}
function tree(c, x, y, s, color, snow = false) {
  place(c, x, y, s)
  rect(c, '#2f2331', -1.9, -27, 3.8, 27)
  for (let j = 0; j < 4; j++) {
    const h = -5 - j * 14, w = 24 - j * 4
    shape(c, color, -w, h, -w * 0.72, h - 8, -w * 0.85, h - 7, 0, h - 33, w * 0.73, h - 10, w * 0.59, h - 11, w, h - 1, 0, h - 5)
    shape(c, snow ? '#edf7ff' : '#b6dfc631', -w, h, 0, h - 33, w * 0.5, h - 15, -2, h - 20)
  }
  c.restore()
}
function logs(c, x, y, s) {
  place(c, x, y, s)
  oval(c, '#28142ea8', 0, -1, 24, 5)
  for (let j = 0; j < 4; j++) for (let i = 0; i < 5 - j; i++) {
    const u = (i * 2 - 4 + j) * 3.85, v = -4 - j * 6.35
    line(c, '#49242a', 8, u - 4, v - 3, u, v)
    oval(c, '#dd8f49', u, v, 3.42)
    oval(c, '#895235', u, v, 2.15)
    oval(c, '#ffc16b', u + 0.5, v, 1.35)
  }
  c.restore()
}

// 切妻の板張り小屋。水車、湯のれん、櫓は村の発展に合わせて追加する。
function house(c, x, y, s, kind, heat, real, snow = false) {
  const inn = kind === 3, tower = kind === 5, mill = kind === 2
  place(c, x, y, s)
  const ink = real ? '#241d1b' : '#38212a'
  const roofs = real ? ['#5e5550', '#77483a', '#495659', '#4a4948'] : ['#397181', '#b4442d', '#286168', '#573c59']
  const roof = roofs[kind % 4]
  oval(c, '#1a0d1659', 3, -1, 60, 8)
  oval(c, '#160e1859', 0, -1, 45, 4.5)
  const lamp = (u, v, w, h) => {
    rect(c, ink, u - 2, v - 2, w + 4, h + 4)
    rect(c, heat ? fade(c, v, v + h, '#fc9941', '#ffeb91', '#ffe8bb') : '#756768', u, v, w, h)
    rect(c, '#572d27', u + w / 2 - 0.6, v, 1.2, h)
    rect(c, '#572d27', u, v + h / 2, w, 1)
    if (heat) glow(c, heat > 0.5 ? '#ff9b276f' : '#ffb13542', u + w / 2, v + h / 2, w * (1.1 + heat))
  }
  const stories = tower ? 3 : inn ? 2 : 1
  for (let i = 0; i < stories; i++) {
    const scale = (tower ? 0.79 : 1) * (1 - i * 0.125)
    place(c, 0, -i * (tower ? 27 : 32), scale)
    rect(c, ink, -42, -35, 85, 35)
    shape(c, fade(c, -60, 0, ink, real ? '#936542' : '#bc7038'), -40, -1, -40, -34, -21, -56, 0, -33, 0, -1)
    rect(c, fade(c, -34, 0, ink, real ? '#65442d' : '#834329'), 0, -34, 41, 33)
    for (let j = -28; j < -2; j += 5) {
      rect(c, '#1d112785', -41, j, 83, 1.5)
      rect(c, '#f4bb6d62', -40, j + 1.5, 39, 0.9)
    }
    for (const post of [-41, -2, 39]) rect(c, ink, post, -34, 3.1, 34)
    rect(c, ink, -28, -23, 14, 23)
    rect(c, '#6e3224', -26, -21, 10, 21)
    lamp(-25, -20, 8, 9)
    lamp(-38, -22, 7, 11)
    lamp(-11, -22, 7, 11)
    lamp(6, -22, 11, 12)
    lamp(22, -22, 11, 12)
    if (i === stories - 1) {
      lamp(-25, -41, 8, 9)
      if (!tower) {
        rect(c, '#423437', 15, -66, 9, 21)
        rect(c, '#855441', 15, -64, 3, 17)
        rect(c, '#342433', 13, -67, 13, 4)
        if (heat) for (let j = 0; j < 5; j++)
          oval(c, '#fff1ce4c', 19 + j * j * 0.4, -70 - j * 5.5, 2.8 + j * 0.9, 3.8 + j)
      }
    }
    const up = tower || inn ? 5 : 0
    shape(c, ink, -22, -58, 25, -58, 50, -32 - up, 49, -28, 4, -28, -21, -51, -46, -27, -48, -31)
    shape(c, fade(c, -58, -31, snow ? '#fff8ef' : roof, snow ? '#9ab2d4' : ink), -22, -57, 25, -57, 44, -36, 51, -33 - up, 48, -31, 4, -31)
    for (let j = 0; j < 9; j++) {
      const u = -20 + 5.1 * j
      line(c, '#ffe7ba33', 1.1, u, -55, u + 24, -32)
    }
    line(c, snow ? '#ffffff' : '#e19c65', 2.2, -47, -32, -21, -58, 25, -58)
    line(c, snow ? '#edf6ff' : '#b87d51', 1.3, -20, -57, 4, -32, 45, -32)
    if (i > 0) {
      rect(c, ink, -46, -7, 92, 4)
      for (let j = -44; j < 47; j += 7) rect(c, ink, j, -14, 2.3, 10)
      rect(c, '#b96937', -46, -15, 92, 2.4)
    }
    c.restore()
  }
  if (tower) {
    line(c, ink, 2.3, -12, -87, -12, -101)
    oval(c, '#ffbb57', -12, -100, 2.2)
  } else if (mill) {
    place(c, 16, -15, 1)
    oval(c, '#342236', 0, 0, 21)
    oval(c, '#99603a', 0, 0, 18)
    oval(c, '#4a3032', 0, 0, 15.5)
    for (let j = 0; j < 12; j++) {
      c.rotate(PI / 6)
      rect(c, '#db9353', -1, -18, 2.3, 18)
      rect(c, '#c68a56', -4.3, -21, 8.6, 2.7)
    }
    oval(c, ink, 0, 0, 6)
    oval(c, '#f9a352', -1, -1, 3.5)
    c.restore()
    logs(c, -39, 2.4, 0.66)
  } else if (inn) {
    rect(c, '#b33631', -33, -24, 24, 14)
    c.fillStyle = '#fff5d4'
    c.font = 'bold 12px sans-serif'
    c.fillText('ゆ', -27, -13)
    for (const u of [-38, -5, 39]) {
      oval(c, '#de4525', u, -22, 4, 6)
      glow(c, '#ffb326ab', u, -22, 11)
    }
    oval(c, '#494054', 28, 2, 29, 7)
    oval(c, '#5fc2b5', 28, 1, 25, 5)
    for (let j = 0; j < 3; j++) {
      const u = 12 + j * 15
      c.beginPath()
      c.moveTo(u, 0)
      c.bezierCurveTo(u - 10, -8, u + 8, -13, u, -20)
      c.strokeStyle = '#fffae6b5'
      c.lineWidth = 2.5
      c.stroke()
    }
  } else logs(c, 37, 1, 0.63)
  if (heat) {
    oval(c, '#ff9e242b', -20, 2, 18, 3)
    glow(c, '#ff89252f', -20, -14, 26 + heat * 20)
  }
  c.restore()
}

function villager(c, x, y, size, color, flip) {
  place(c, x, y, size)
  if (flip) c.scale(-1, 1)
  oval(c, '#39253878', 0, -0.5, 11, 3)
  rect(c, '#302438', -6, -10, 4, 10)
  rect(c, '#302438', 2, -10, 4, 10)
  oval(c, '#372632', -3, -1, 4, 2)
  oval(c, '#372632', 5, -1, 4, 2)
  oval(c, color, 0, -12, 8, 9)
  oval(c, '#422b35', 0, -24, 10, 10.4)
  oval(c, '#ffc891', 2, -23, 8, 7.6)
  oval(c, '#432532', 6, -23, 1.25, 1.65)
  oval(c, '#f38663', 2.9, -20, 2.2, 1.4)
  oval(c, color, 0, -30.5, 9.6, 7.7)
  oval(c, color, 0, -37.2, 3.3)
  rect(c, '#ffcd78', -11, -30, 22, 4)
  line(c, '#f1ab5b', 3.5, -7, -17, 6, -17)
  line(c, '#855134', 5.5, -3, -10, 12, -13)
  oval(c, '#e8a756', 12, -13, 2.7)
  oval(c, '#ffcd90', -1, -10, 3)
  c.restore()
}

function flame(c, x, y, size, time) {
  place(c, x, y, size)
  glow(c, '#ff751bb1', 0, -7, 39)
  for (let j = -1; j <= 1; j++) {
    const u = j * 5, tip = -18 - 5 * cos(time * 8 - j * 3) + 4 * Math.abs(j)
    c.fillStyle = j === 0 ? '#ffcb30' : '#ff6c21'
    c.beginPath()
    c.moveTo(u, 0)
    c.bezierCurveTo(u - 13, -4, u - 2, -10, u - 4 + sin(time * 6 + j) * 3, tip)
    c.bezierCurveTo(u + 1, -12, u + 11, -4, u, 0)
    c.fill()
  }
  oval(c, '#fffa9d', 0, -5, 3.5, 6)
  c.restore()
}
function stove(c, x, y, size, heat) {
  place(c, x, y, size)
  oval(c, '#26122577', 1, -1, 55, 10)
  for (const u of [-26, 18]) rect(c, '#1e1c29', u, -14, 9, 14)
  rect(c, '#221e2a', 10, -116, 13, 56)
  rect(c, '#5b4c4c', 12, -113, 3, 51)
  rect(c, '#151825', 7, -118, 19, 6)
  rect(c, '#272433', -32, -67, 64, 58)
  rect(c, '#171826', -36, -71, 72, 8)
  rect(c, '#87726a', -36, -71, 72, 2)
  rect(c, '#bb764d', -24, -58, 48, 38)
  rect(c, '#171826', -21, -55, 42, 32)
  if (heat > 0) {
    glow(c, '#ff65164f', 0, -36, 120)
    flame(c, 0, -25, 0.55 + 0.83 * heat, 0)
  }
  for (let j = -16; j <= 16; j += 8) rect(c, '#332632', j, -36, 2, 14)
  oval(c, '#ffcb71', 28, -39, 3)
  logs(c, 55, 0, 1.1)
  c.restore()
}

// 村の絵葉書。端末に依存しない座標で描き、累計で施設と働く村人が増えていく。
function postcard(canvas, real, progress) {
  const c = canvas.getContext('2d')
  const { level, heat: warmth } = progress
  const heat = clamp(warmth / 100)
  c.save()
  c.setTransform(canvas.width / 1000, 0, 0, canvas.height / 500, 0, 0)
  rect(c, fade(c, 0, 240, real ? '#142333' : '#17254e', real ? '#6e6b83' : '#8a739f', '#faa16b', '#fff0a7'), 0, 0, 1000, 500)
  for (let i = 0; i < 93; i++) {
    const x = wave(i) * 1000, y = wave(235 + i) * 131
    oval(c, '#ffe6c6bd', x, y, i % 9 ? 1 : 2)
    if (i % 9 === 0) glow(c, '#ffedd88d', x, y, 8)
  }
  glow(c, '#fff3bd96', 672, 88, 118)
  oval(c, '#ffedc5', 672, 88, 34)
  for (let j = 0; j < 3; j++) {
    const ridge = ['#705778', '#484269', '#283856'][j]
    const skyline = [0, 243]
    for (let i = 0; i <= 50; i++) {
      const u = i * 20
      const y = 124 + j * 33 + 33 * sin(u / 57 + j) + 27 * sin(u / 217) + wave(i * 3 + j) * 19
      skyline.push(u, y)
    }
    shape(c, ridge, ...skyline, 1000, 243)
  }
  rect(c, fade(c, 224, 335, '#ea9169', '#8b7493', '#435a7d'), 0, 224, 1000, 150)
  for (let i = 0; i < 115; i++) {
    const y = 225 + wave(120 + i) * 89
    const x = i % 3 ? wave(310 + i) * 1000 : 635 + wave(i) * 66
    rect(c, i % 3 ? '#f5bb9c61' : '#ffe99fca', x, y, 6 + wave(i + 90) * 39, 1 + (i % 3))
  }
  shape(c, '#1e3444', 0, 211, 170, 221, 280, 257, 442, 265, 492, 264, 645, 279, 804, 250, 1000, 214, 1000, 500, 0, 500)
  for (let i = 0; i < 128; i++) {
    const x = 1000 * wave(i)
    if (x < 313 || x > 768) tree(c, x, 263 - Math.abs(500 - x) * 0.08, 0.4 + wave(i + 2), '#273449')
  }
  const soil = fade(c, 265, 500, '#976747', '#ca8349', '#75523c', '#392b38')
  c.fillStyle = soil
  c.beginPath()
  c.moveTo(0, 280)
  c.bezierCurveTo(388, 236, 459, 306, 1000, 247)
  c.lineTo(1000, 500)
  c.lineTo(0, 500)
  c.fill()
  c.fillStyle = fade(c, 292, 500, '#ffba65', '#cc8658', '#a46348')
  c.beginPath()
  c.moveTo(456, 288)
  c.bezierCurveTo(675, 365, 294, 358, 640, 500)
  c.lineTo(432, 500)
  c.bezierCurveTo(268, 376, 623, 345, 428, 288)
  c.fill()
  for (let i = 0; i < 370; i++) {
    const x = wave(i) * 1000, y = 299 + wave(i * 13) * 201
    oval(c, i % 4 ? '#ffb84496' : '#ed5d2d94', x, y, 1.2 + wave(i * 21) * 4, 1.4, wave(i * 31) - 0.5)
  }
  for (const [x, y, s] of [[95, 317, 2.5], [332, 302, 1.5], [628, 306, 1.3], [825, 298, 1.3], [940, 329, 2.3]])
    tree(c, x, y, s, '#193836')
  if (level >= 5) {
    for (const x of [181, 258, 737, 789, 939]) house(c, x, 266, 0.72, 1, heat, real)
    house(c, 860, 300, 1.93, 5, heat, real)
  }
  if (level >= 4) {
    for (const x of [360, 445, 553, 632]) house(c, x, 299 - wave(x) * 17, 0.95, x % 2, heat, real)
  }
  if (level >= 2) house(c, 227, 349, 1.57, 2, heat, real)
  if (level >= 3) house(c, 729, 342, 1.73, 3, heat, real)
  if (level >= 1) house(c, 464, 339, 1.92, 1, heat, real)
  for (let j = 0; j < level; j++) {
    const [x, y] = [[392, 377], [284, 399], [681, 369], [604, 408], [550, 431]][j]
    villager(c, x, y, 1.2 + j / 30, ['#c53524', '#358193', '#cc543e', '#3e5946', '#bb4033'][j], j > 1)
  }
  for (const x of [124, 331, 649, 850]) {
    if (level < 2) break
    const y = 422 + wave(x) * 26
    rect(c, '#251e27', x, y - 78, 5, 78)
    rect(c, '#352836', x - 6, y - 78, 29, 4)
    rect(c, '#422337', x + 15, y - 76, 2, 25)
    glow(c, '#ffa330b7', x + 16, y - 57, 61)
    oval(c, '#d15223', x + 16, y - 57, 9, 13)
    oval(c, '#ffdf83', x + 16, y - 57, 6, 10)
  }
  logs(c, 226, 450, 2)
  stove(c, 786, 472, 1.35, heat)
  for (const x of [0, 26, 79, 962, 993, 1012]) tree(c, x, 512 - wave(x) * 80, 2.6 + wave(x + 5), '#132732')
  c.restore()
}

function season(g) {
  if (g.phase === 'title') return 0
  const count = max(0, g.score - (g.phase === 'hit' ? 1 : 0))
  if (count === 1000 && (g.phase === 'festival' || g.phase === 'ending')) return 6
  return count >= 100 ? 1 + ((floor(count / 100) - 1) % 5) : 0
}
const sky = [
  [],
  ['#98264cc9', '#fa603976', '#ffa12958', '#a03f2150', '#4c193eac'],
  ['#040822ef', '#0c2045df', '#202b5bc6', '#101937cc', '#130e22e2'],
  ['#6280a0a8', '#e1eef693', '#b6ebff43', '#ecf6ffac', '#dbe9f3f2'],
  ['#e2a1de91', '#ffbeea75', '#ffd9ee33', '#ffb1c337', '#f49da37a'],
  ['#022b41ed', '#045957c8', '#17523784', '#12352d96', '#001e28cc'],
  ['#45215fe4', '#a14d86bc', '#ffa53693', '#9b581977', '#3f182ab9'],
]

function skyScene(c, w, h, stage, real) {
  if (!stage) return
  const unit = min(w, h)
  const sunset = stage === 1, night = stage === 2, snow = stage === 3, blossom = stage === 4
  rect(c, fade(c, 0, h, ...sky[stage]), 0, 0, w, h)
  if (sunset || night) {
    const x = w * (real ? 0.335 : 0.66), y = h * (sunset ? 0.346 : 0.224)
    const r = unit * (sunset ? 0.044 : 0.033)
    glow(c, night ? '#b8d8ff99' : '#ffbe35de', x, y, r * 6.4)
    if (night) {
      for (let i = 0; i < 137; i++) {
        const u = (0.13 + wave(i) * 0.74) * w, v = (0.02 + wave(i + 124) * 0.295) * h
        const d = (0.00075 + wave(88 + i) * 0.0011) * unit
        oval(c, '#ddf4ff99', u, v, d)
        if (!(i % 8)) {
          line(c, '#f5ecff8a', d, u, v - d * 3, u, v + d * 3)
          line(c, '#f5ecff8a', d, u - d * 2, v, u + d * 2, v)
        }
      }
    }
    oval(c, night ? '#ffffed' : '#fff7afc4', x, y, r)
    if (night) for (let i = 0; i < 7; i++) {
      const a = i * 2.33
      oval(c, '#a8bfd135', x + cos(a) * r * 0.65, y + sin(a) * r * 0.54, r * (0.1 + wave(i * 5) * 0.14))
    }
    glow(c, night ? '#b1bcff3f' : '#ffda7871', x, h * 0.52, unit * 0.24)
  } else if (blossom || snow) {
    // 用意された背景の左右にだけ新しい梢を差し込み、中央の判定位置は隠さない。
    for (const side of [0, 1]) {
      place(c, side * w, 0, unit)
      c.scale(side ? -1 : 1, 1)
      if (snow) {
        for (let i = 0; i < 4; i++) tree(c, 0.012 + i * 0.038, h / unit * (0.58 - wave(i) * 0.04), 0.0041 - i * 0.00055, real ? '#314754' : '#44657a', true)
      } else {
        line(c, '#58303c', 0.017, -0.04, 0.23, 0.092, 0.11, 0.263, 0.073, 0.37, -0.01)
        line(c, '#563a42', 0.009, 0.142, 0.1, 0.217, 0.153, 0.33, 0.156)
        for (let i = 0; i < 195; i++) {
          const a = wave(i * 3 + side + 71) * 0.385
          const b = (0.12 - a * 0.33) + 0.164 * (wave(i + 161 * side) - 0.5)
          const rad = 0.004 + wave(i + 77) * 0.019
          const hue = ['#ca6581ca', '#ed93ac', '#f6abc1', '#ffbad6', '#ffe2f3'][floor(i / 39)]
          oval(c, hue, a, i % 4 ? b : 0.145 + b / 3, rad, rad * 0.76, wave(i))
        }
      }
      c.restore()
    }
    for (let i = 0; i < 250; i++) {
      const u = wave(i) * w, v = (0.66 + wave(i + 99) * 0.34) * h
      oval(c, snow ? '#fbffff8f' : '#ffe2efad', u, v, unit * 0.0045, unit * 0.0019, wave(i + 70) - 0.5)
    }
  } else {
    const glowHue = stage === 6 ? '#ffe482b6' : '#66ffe186'
    glow(c, glowHue, w * 0.5, h * 0.42, unit * 0.54)
    for (let j = 0; j < 15; j++) {
      const x = (wave(j) * 1.2 - 0.1) * w, v = unit * (0.026 + wave(j + 34) * 0.07)
      const shift = (w / 2 - x) * 0.63
      shape(c, fade(c, 0, h * 0.71, stage === 6 ? '#ffed9f42' : '#aefff02b', '#ffffd100'), x, 0, x + v, 0, x + shift + v * 1.67, h * 0.74, x + shift, h * 0.74)
    }
  }
}
function village(c, w, h, stage, real, progress) {
  const level = progress.level
  const heat = max(stage === 1 || stage === 2 ? 0.42 : 0, clamp(progress.heat / 100))
  const portrait = w < 0.9 * h
  const unit = min(h, w * 1.31)
  const base = h * (real ? 0.61 : portrait ? 0.595 : 0.627)
  const ground = h * (real ? 0.565 : 0.59)
  const scale = unit / 997
  const home = (u) => (real ? 1 - u : u) * w
  if (stage === 1 || stage === 2) {
    const x = real ? w * 0.088 : w * 0.865
    const y = real ? h * 0.482 : h * 0.473
    glow(c, '#ffad3763', x, y, 76 * scale)
  }
  if (!level) return
  c.save()
  if (real) c.globalAlpha = 0.88
  if (level === 5) {
    for (let j = 0; j < 4; j++) house(c, home(0.12 + 0.064 * j), ground - scale * 14, scale * 0.63, j % 2, heat, real, stage === 3)
    house(c, home(0.075), base - scale * 20, scale * 1.29, 5, heat, real, stage === 3)
  }
  if (level >= 4) {
    for (const x of [0.736, 0.82, 0.93]) house(c, home(x), ground, scale * 0.84, 0, heat, real, stage === 3)
  }
  if (level >= 3) house(c, home(0.87), base, scale * 1.32, 3, heat, real, stage === 3)
  house(c, home(0.156), base, scale * 1.22, 1, heat, real, stage === 3)
  if (level >= 2) house(c, home(0.055), base + 11 * scale, scale * 1.1, 2, heat, real, stage === 3)
  for (let i = 0; i < level; i++) {
    const u = [0.176, 0.099, 0.85, 0.89, 0.128][i]
    villager(c, home(u), base + scale * (26 + (i % 3) * 9), scale * 0.8, ['#c03923', '#25718e', '#e18a24', '#c03923', '#334f61'][i], u > 0.5)
  }
  c.restore()
}

// 落雪・花びらは同じ通過時刻で位置が一致するよう時刻から直接計算。ランダム再抽選はしない。
function weather(c, w, h, stage, real, t) {
  const unit = min(w, h)
  if (stage === 2) {
    const x = (real ? 0.188 : 0.829) * w, y = h * 0.705
    place(c, x, y, unit / 590)
    oval(c, '#27101586', 0, -1, 35, 6)
    for (const d of [1, -1]) {
      line(c, '#481c1d', 7, -22, d * 6 - 4, 21, -d * 6 - 4)
      oval(c, '#d68149', 21, -d * 6 - 4, 3.5)
    }
    flame(c, 0, -7, 1.6, t)
    for (let j = 0; j < 10; j++) {
      const k = (wave(j) + t * 0.51) % 1
      oval(c, '#ffdf8dda', 11 * sin(t * 2 + j) + k * 14, -11 - k * 63, 1.6 * (1 - k))
    }
    c.restore()
  }
  if (stage < 3) return
  const count = [0, 0, 0, 101, 58, 42, 73][stage]
  for (let i = 0; i < count; i++) {
    const scale = wave(i + 32)
    const progress = (wave(i + 250) + t * (stage >= 5 ? 0.043 : 0.091) * (0.68 + scale * 0.84)) % 1
    const y = h * (stage >= 5 ? 1.04 - 1.09 * progress : progress * 1.09 - 0.045)
    const x = w * ((wave(i + 203) + 0.13 * progress + 0.03 * sin(t * 1.33 + i * 15)) % 1)
    const r = max(0.7, unit * (0.001 + scale * 0.003))
    if (stage === 3) oval(c, i % 4 ? '#fffefeaf' : '#ffffff', x, y, r)
    else if (stage === 4) oval(c, i % 3 ? '#ffe3f1' : '#ff9fb9', x, y, r * 2.15, r, i + sin(t * 2 + i) * 2)
    else {
      const v = r * (0.58 + 0.42 * sin(t * 2 + i))
      oval(c, stage === 5 ? '#93ffe846' : '#ffcf3946', x, y, v * 3.8)
      oval(c, '#fffac3', x, y, v)
    }
  }
}
const enabled = (g) => !!g.rule && g.rule !== 'classic'
export function createLandscape(gameElement) {
  const picture = gameElement.querySelector('#scenery')
  function layer(id) {
    const canvas = document.createElement('canvas')
    canvas.id = id
    canvas.hidden = true
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
    return canvas
  }
  const still = layer('hamlet'), air = layer('weather')
  picture.after(still, air)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let stamp = '', frame = -1
  function resize() {
    stamp = ''
    frame = -1
  }
  function fit(canvas, pixels) {
    const w = max(1, gameElement.clientWidth), h = max(1, gameElement.clientHeight)
    const s = min(2, devicePixelRatio, Math.sqrt(pixels / (w * h)))
    const width = max(1, Math.round(w * s)), height = max(1, Math.round(h * s))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const c = canvas.getContext('2d')
    c.clearRect(0, 0, width, height)
    return c
  }
  function draw(g, t, real, progress) {
    const stage = enabled(g) ? season(g) : -1
    if (stage < 0 || (!stage && !progress.level)) {
      if (!still.hidden) {
        still.hidden = air.hidden = true
        resize()
      }
      return
    }
    const key = [stage, real, progress.level, Math.ceil(clamp(progress.heat / 100) * 4)].join()
    if (key !== stamp) {
      const c = fit(still, 1350000)
      skyScene(c, still.width, still.height, stage, real)
      village(c, still.width, still.height, stage, real, progress)
      still.hidden = false
      air.hidden = stage < 2
      if (stage >= 2) fit(air, 405000)
      stamp = key
      frame = -1
    }
    const now = reduce.matches ? 0 : floor(t * 24)
    if (stage < 2 || now === frame) return
    frame = now
    const c = air.getContext('2d')
    c.clearRect(0, 0, air.width, air.height)
    weather(c, air.width, air.height, stage, real, now / 24)
  }
  function print(c, g, real, progress) {
    if (!enabled(g)) return
    const { width, height } = c.canvas
    const stage = season(g)
    c.save()
    skyScene(c, width, height, stage, real)
    village(c, width, height, stage, real, progress)
    weather(c, width, height, stage, real, 2.27)
    c.restore()
  }
  return { draw, resize, postcard, print }
}
