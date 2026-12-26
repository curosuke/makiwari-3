import { gameTitle, lang } from './i18n.mjs'

const face = { 'zh-CN': 'NotoSC', 'zh-TW': 'NotoTC', ko: 'NotoKR' }[lang]
const titleText = gameTitle.slice(0, -1).trim()
const titleFont = face ? '900 160px ' + face : '400 160px Dela'

// 欧文は小文字の高さを揃え、ñ・û・ä の記号と g・p の下端を弧から自然に出す。
function lettering(c) {
  c.font = titleFont
  const xHeight = !face && c.measureText('x')
  const glyphs = Array.from(titleText, (letter, i) => {
    if (letter === ' ') return { width: 23 }
    const m = c.measureText(letter)
    const { actualBoundingBoxAscent: top, actualBoundingBoxDescent: bottom } = xHeight || m
    const left = m.actualBoundingBoxLeft
    const right = m.actualBoundingBoxRight
    const initial = !face && (!i || titleText[i - 1] === ' ')
    const height = face ? 152 : titleText.length > 9 ? 76 : 92
    const sy = (height / (top + bottom)) * (initial ? 1.1 : 1)
    const sx = sy * (initial ? 1.08 : 1)
    return {
      letter,
      width: (right + left) * sx,
      sy,
      sx,
      initial,
      dx: (left - right) / 2,
      dy: (top - bottom) / 2,
    }
  })
  const gap = face ? 13 : 9
  const fit = (566 - gap * (glyphs.length - 1)) / glyphs.reduce((sum, g) => sum + g.width, 0)
  let x = 124
  const row = []
  for (const g of glyphs) {
    const center = x + (g.width * fit) / 2
    const t = (center - 407) / 283
    const y = (face ? 111 : g.initial ? 121 : 125) + 25 * t * t
    if (g.letter) row.push([g.letter, center, y, 160, 0.14 * t, g.sy, g.sx * fit, g.dx, g.dy])
    x += g.width * fit + gap
  }
  return row
}

export async function title(canvas, real = false) {
  if (document.fonts)
    await Promise.allSettled([
      lang === 'ja'
        ? document.fonts.load('800 144px Round', '薪割り')
        : document.fonts.load(titleFont, titleText),
      document.fonts.load('400 160px Dela', '３'),
    ])
  const c = canvas.getContext('2d')
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, canvas.width, canvas.height)
  c.scale(2, 2)
  c.lineJoin = c.lineCap = 'round'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const kana = new Path2D(
    'M-55 -48Q-54 -63 -37 -62Q-22 -61 -23 -47L-26 -5Q-26 14 -43 13Q-58 12 -58 -4Z M13 -51Q12 -68 30 -67Q47 -67 48 -50C53 19 39 42 -6 60Q-26 67 -33 51Q-38 38 -25 31C10 17 18 3 13 -51Z',
  )
  const ink = real ? '#22160d' : '#4a200f'
  const characters =
    lang === 'ja'
      ? [
          ['薪', 254, 130, 188, -0.093, 1.02],
          ['割', 439, 117, 181, -0.025, 1.04],
          ['り', 601, 126, 158, 0.047, 1.06],
        ]
      : lettering(c)
  characters.push(['３', lang === 'ja' ? 784 : 807, 132, 216, 0.093, 1.08])
  function layer(y, stroke, col) {
    for (const [letter, x, top, size, angle, sy, sx, dx = 0, dy = 0] of characters) {
      c.save()
      c.translate(x, top + y)
      c.rotate(angle)
      c.scale(sx ?? (letter === 'り' ? 1.12 : 1), sy)
      c.font = sx ? titleFont : letter === '３' ? '400 ' + size + 'px Dela' : '800 ' + size + 'px Round'
      const latin = sx && !face
      if (stroke) {
        c.lineWidth = latin ? stroke * 1.05 : stroke
        c.strokeStyle = col
        if (letter === 'り') c.stroke(kana)
        else if (latin) {
          // 長い綴りでも左右の輪郭が縦の輪郭と同じ太さに見えるように補う。
          const shift = stroke * Math.max(0, 1 / sx - 1) * 0.42
          c.strokeText(letter, dx - shift, dy)
          c.strokeText(letter, dx + shift, dy)
        } else c.strokeText(letter, dx, dy)
      }
      if (!stroke) {
        const grad = latin
          ? c.createLinearGradient(0, -46, 0, 45)
          : c.createLinearGradient(0, -size * 0.39, 0, size * 0.33)
        const colors = real
          ? letter === '３'
            ? ['#fff2bf', '#e5c585', '#daac65', '#ab7743']
            : ['#fffbed', '#fff1d2', '#f7e5c6', '#dfc7a2']
          : letter === '３'
            ? ['#fff67a', '#ffcf1d', '#ff9d12', '#f46b09']
            : ['#fffef1', '#fffbe3', '#ffefb3', '#ffcc68']
        colors.forEach((v, i) => grad.addColorStop([0, 0.53, 0.55, 1][i], v))
        c.fillStyle = grad
        if (letter === 'り') c.fill(kana)
        else c.fillText(letter, dx, dy)
      }
      c.restore()
    }
  }
  function ray(x, y, angle, len) {
    c.save()
    c.translate(x + (lang === 'ja' ? 0 : x > 500 ? 30 : -30), y)
    c.rotate(angle)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(len, -11)
    c.lineTo(len + 3, 12)
    c.closePath()
    c.strokeStyle = ink
    c.lineWidth = 11
    c.stroke()
    c.fillStyle = '#ffdf48'
    c.fill()
    c.restore()
  }
  if (!real) {
    ray(127, 122, 3.67, 56)
    ray(120, 157, 3.19, 60)
    ray(126, 188, 2.77, 39)
    ray(924, 123, -0.56, 52)
    ray(930, 157, -0.08, 56)
    ray(926, 186, 0.44, 39)
  }
  for (let j = real ? 8 : 16; j >= 0; j -= 4) layer(j, 34, ink)
  for (let j = 10; j >= 0; j -= 2) layer(j, 13, real ? '#714322' : '#a44a19')
  layer(0, 11, ink)

  layer(-1, 0)
  function leaf(x, y, a, scale) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.scale(scale, scale)
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-7, -42, 19, -72, 72, -74)
    c.quadraticCurveTo(65, -11, 0, 0)
    c.closePath()
    c.strokeStyle = ink
    c.lineWidth = 14
    c.stroke()
    c.fillStyle = '#9cdb44'
    c.fill()
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(55, -56)
    c.lineTo(70, -71)
    c.quadraticCurveTo(63, -11, 0, 0)
    c.fillStyle = '#589f2d'
    c.fill()
    c.restore()
  }
  if (real) return
  const [sprout, stem] = lang === 'ja' ? [168, 88] : [115, 84]
  leaf(sprout, stem, -1.29, 0.81)
  leaf(sprout - 6, stem - 4, -0.41, 0.64)
}
