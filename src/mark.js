export async function title(canvas, real = false) {
  if (document.fonts)
    await Promise.allSettled([
      document.fonts.load('800 144px Round', '巻き割り'),
      document.fonts.load('400 160px Dela', '3'),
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
  const characters = [
    ['巻', 215, 134, 165, -0.108, 1.04],
    ['き', 373, 116, 144, -0.063, 1.06],
    ['割', 530, 119, 166, 0.006, 1.05],
    ['り', 678, 128, 147, 0.058, 1.05],
    ['3', 838, 130, 201, 0.105, 1.14],
  ]
  function layer(y, stroke, col) {
    for (const [letter, x, top, size, angle, sy] of characters) {
      c.save()
      c.translate(x, top + y)
      c.rotate(angle)
      c.scale(1, sy)
      c.font = letter === '3' ? '400 ' + size + 'px Dela' : '800 ' + size + 'px Round'
      if (stroke) {
        c.lineWidth = stroke
        c.strokeStyle = col
        if (letter === 'り') c.stroke(kana)
        else c.strokeText(letter, 0, 0)
      }
      if (!stroke) {
        const grad = c.createLinearGradient(0, -size * 0.39, 0, size * 0.33)
        const colors = real
          ? letter === '3'
            ? ['#fff2bf', '#e5c585', '#daac65', '#ab7743']
            : ['#fffbed', '#fff1d2', '#f7e5c6', '#dfc7a2']
          : letter === '3'
            ? ['#fff67a', '#ffcf1d', '#ff9d12', '#f46b09']
            : ['#fffef1', '#fffbe3', '#ffefb3', '#ffcc68']
        colors.forEach((v, i) => grad.addColorStop([0, 0.53, 0.55, 1][i], v))
        c.fillStyle = grad
        if (letter === 'り') c.fill(kana)
        else c.fillText(letter, 0, 0)
      }
      c.restore()
    }
  }
  function ray(x, y, angle, len) {
    c.save()
    c.translate(x, y)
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
    ray(106, 122, 3.67, 56)
    ray(98, 157, 3.19, 60)
    ray(103, 188, 2.77, 39)
    ray(962, 123, -0.56, 52)
    ray(965, 157, -0.08, 56)
    ray(966, 186, 0.44, 39)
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
  leaf(149, 84, -1.29, 0.86)
  leaf(144, 79, -0.41, 0.65)
}
