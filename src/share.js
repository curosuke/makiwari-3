import { labels } from './forest.mjs'
export function gameURL(location) {
  if (!/^https?:$/.test(location.protocol)) return ''
  const host = location.hostname.toLowerCase()
  if (
    !host.includes('.') ||
    host.endsWith('.local') ||
    host.endsWith('.localhost') ||
    host.endsWith('.test') ||
    /^[\d.]+$/.test(host)
  )
    return ''
  return location.origin + location.pathname
}
export function postText(score, saved, best) {
  return (
    '『巻き割り3』で薪を' +
    score +
    '本割った！\nぬいぐるみの見送り ' +
    saved +
    '回 ｜ 自己ベスト ' +
    best +
    '本\n#巻き割り3'
  )
}
export function postLinks(body, url) {
  const text = body + (url ? '\n' + url : '')
  const param = encodeURIComponent(text)
  return {
    text,
    x: 'https://x.com/intent/tweet?text=' + param,
    line: 'https://line.me/R/share?text=' + param,
  }
}

export function setupShare($, get) {
  const dialog = $('shareSheet')
  let url,
    body,
    combined,
    blob,
    attachment,
    busy = false
  function reset() {
    $('shareStatus').textContent = ''
    $('rawText').hidden = true
  }
  $('shareOpen').onclick = async () => {
    if (busy) return
    busy = true
    attachment = null
    reset()
    const { game, best, scene, draw, background } = get()
    url = gameURL(location)
    if (url && game.rule === 'daily') url += '?mode=daily'
    const detail =
      game.rule === 'daily'
        ? game.day + ' 今日の100本　反応合計 ' + (game.ms / 1000).toFixed(3) + '秒'
        : labels[game.rule]
    body =
      game.rule === 'classic'
        ? postText(game.score, game.saved, best)
        : '『巻き割り3』' +
          detail +
          '\n薪を' +
          game.score +
          '本割った！　ベスト ' +
          best +
          '本' +
          (game.rule === 'zen' ? '' : '\n見送り ' + game.saved + '回　会心 ' + game.critical + '回') +
          '\n#巻き割り3' +
          (game.rule === 'daily' ? ' #今日の100本' : '')
    const links = postLinks(body, url)
    combined = links.text
    $('postX').href = links.x
    $('postLine').href = links.line
    $('rawText').value = combined
    $('systemShare').hidden = !navigator.share
    $('sharePicture').hidden = true
    $('saveCard').hidden = true
    dialog.showModal()
    try {
      const card = document.createElement('canvas')
      card.width = 1440
      card.height = 810
      const c = card.getContext('2d')
      const image = new Image()
      image.src = $('scenery').querySelector('img').src
      await image.decode()
      c.drawImage(image, 0, 0, 1440, 810)
      background(c)
      try {
        scene.printScene(c, game.score)
      } finally {
        draw()
      }
      if ($('logo').hidden) {
        c.font = '900 102px sans-serif'
        c.fillStyle = '#49230f'
        c.textAlign = 'center'
        c.fillText('巻き割り3', 720, 138)
      } else c.drawImage($('logo'), 370, 8, 700, 181)
      const badge = c.createLinearGradient(0, 634, 0, 808)
      badge.addColorStop(0, '#fffbde')
      badge.addColorStop(1, '#ffdf97')
      c.lineWidth = 7
      c.strokeStyle = '#552714'
      c.fillStyle = badge
      c.beginPath()
      if (c.roundRect) c.roundRect(404, 638, 632, 140, 56)
      else c.rect(404, 638, 632, 140)
      c.fill()
      c.stroke()
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = '#502209'
      c.font = '900 68px Round'
      c.fillText(game.score + ' 本', 720, 681, 572)
      c.font = '900 29px Round'
      c.fillText(
        game.rule === 'daily'
          ? detail
          : labels[game.rule] +
              '　' +
              (game.rule === 'zen' ? '' : '見送り ' + game.saved + '回　') +
              'ベスト ' +
              best +
              '本',
        720,
        746,
        550,
      )
      const file = await new Promise((resolve) => card.toBlob(resolve, 'image/png'))
      if (!file) throw Error('PNG')
      attachment = new File([file], 'maki3-' + game.score + '.png', { type: file.type })
      if (blob) URL.revokeObjectURL(blob)
      blob = URL.createObjectURL(file)
      $('saveCard').href = $('sharePicture').src = blob
      $('saveCard').download = 'maki3-' + game.score + '.png'
      $('saveCard').hidden = $('sharePicture').hidden = false
    } catch {
      $('shareStatus').textContent = '画像を作成できませんでした。文章は共有できます。'
    } finally {
      busy = false
    }
  }
  $('copy').onclick = async () => {
    reset()
    try {
      await navigator.clipboard.writeText(combined)
      $('shareStatus').textContent = 'シェア用の文章をコピーしました'
    } catch {
      $('rawText').hidden = false
      $('rawText').focus()
      $('rawText').select()
      $('shareStatus').textContent = '選択した文章をコピーしてください'
    }
  }
  $('systemShare').onclick = async () => {
    reset()
    try {
      const payload = { title: '巻き割り3', text: body, ...(url ? { url } : {}) }
      if (attachment && navigator.canShare?.({ ...payload, files: [attachment] }))
        payload.files = [attachment]
      await navigator.share(payload)
    } catch (err) {
      if (err.name !== 'AbortError') $('shareStatus').textContent = '文章をコピーして共有できます'
    }
  }
  $('shareClose').onclick = () => dialog.close()
}
