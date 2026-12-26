import { dict, gameTitle, lang, modes } from './i18n.mjs'

const t = dict({
  one: [
    '{0} 本',
    '{0} log',
    '{0} 根',
    '{0} 根',
    '{0}개',
    '{0} tronco',
    '{0} bûche',
    '{0} Scheit',
    '{0} tora',
  ],
  many: [
    '{0} 本',
    '{0} logs',
    '{0} 根',
    '{0} 根',
    '{0}개',
    '{0} troncos',
    '{0} bûches',
    '{0} Scheite',
    '{0} toras',
  ],
  split: [
    '薪を{0}本割った！',
    'I split {1}!',
    '我劈了 {0} 根木柴！',
    '我劈了 {0} 根木柴！',
    '장작 {0}개를 쪼갔어요!',
    '¡Partí {1}!',
    'J’ai fendu {1} !',
    'Ich habe {1} gespalten!',
    'Rachei {1}!',
  ],
  best: [
    'ベスト {0}本',
    'Best {0}',
    '最佳 {0} 根',
    '最佳 {0} 根',
    '최고 {0}개',
    'Récord {0}',
    'Record {0}',
    'Rekord {0}',
    'Recorde {0}',
  ],
  spared: [
    '見送り {0}回',
    'Spared {0}',
    '放过 {0} 次',
    '放過 {0} 次',
    '보낸 횟수 {0}',
    'Salvados {0}',
    'Épargnés {0}',
    'Verschont {0}',
    'Poupados {0}',
  ],
  critical: [
    '会心 {0}回',
    'Perfect hits {0}',
    '会心一击 {0} 次',
    '會心一擊 {0} 次',
    '회심의 일격 {0}회',
    'Golpes perfectos {0}',
    'Coups parfaits {0}',
    'Volltreffer {0}',
    'Golpes perfeitos {0}',
  ],
  reaction: [
    '反応合計 {0}秒',
    'Total reaction time {0} s',
    '总反应时间 {0} 秒',
    '總反應時間 {0} 秒',
    '총 반응 시간 {0}초',
    'Tiempo de reacción total {0} s',
    'Temps de réaction total {0} s',
    'Reaktionszeit gesamt {0} s',
    'Tempo de reação total {0} s',
  ],
  noPicture: [
    '画像を作成できませんでした。文章は共有できます。',
    'Couldn’t create the image. You can still share the text.',
    '图片生成失败，仍可分享文字。',
    '無法建立圖片，仍可分享文字。',
    '이미지를 만들 수 없어요. 글은 공유할 수 있어요.',
    'No se pudo crear la imagen. Puedes compartir el texto.',
    'Création de l’image impossible. Vous pouvez partager le texte.',
    'Bild konnte nicht erstellt werden. Du kannst den Text teilen.',
    'Não foi possível criar a imagem. Você pode compartilhar o texto.',
  ],
  copied: [
    'シェア用の文章をコピーしました',
    'Text copied',
    '已复制分享文字',
    '已複製分享文字',
    '공유 문구를 복사했어요.',
    'Texto copiado',
    'Texte copié',
    'Text kopiert',
    'Texto copiado',
  ],
  copySelected: [
    '選択した文章をコピーしてください',
    'Copy the selected text.',
    '请复制选中的文字。',
    '請複製選取的文字。',
    '선택한 글을 복사하세요.',
    'Copia el texto seleccionado.',
    'Copiez le texte sélectionné.',
    'Kopiere den markierten Text.',
    'Copie o texto selecionado.',
  ],
  copyInstead: [
    '文章をコピーして共有できます',
    'Copy the text to share it.',
    '可以复制文字进行分享。',
    '可以複製文字來分享。',
    '문구를 복사해 공유할 수 있어요.',
    'Copia el texto para compartirlo.',
    'Copiez le texte pour le partager.',
    'Kopiere den Text, um ihn zu teilen.',
    'Copie o texto para compartilhar.',
  ],
})

export function gameURL(location, rule, language = lang) {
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
  // 共有してよい値だけを組み立て、元ページに付いているパラメーターは引き継がない。
  const url = new URL(location.origin + location.pathname)
  if (rule === 'daily') url.searchParams.set('mode', 'daily')
  if (language !== 'ja') url.searchParams.set('lang', language)
  return url.href
}

const hashtag = (name) => '#' + name.replace(/[^\p{L}\p{M}\p{N}_]/gu, '')
const separator = lang === 'ja' ? '　' : ' · '

export function shareMessage(game, best) {
  const { score, saved, rule, critical, day, ms } = game
  const daily = rule === 'daily'
  const heading = t(score === 1 ? 'one' : 'many', score)
  const split = t('split', score, heading)
  const bestText = t('best', best)
  const spared = t('spared', saved)
  const title = lang === 'ja' ? '『' + gameTitle + '』' : gameTitle
  const mode = modes[rule]
  const time = daily
    ? t(
        'reaction',
        (ms / 1000).toLocaleString(lang, {
          minimumFractionDigits: 3,
          maximumFractionDigits: 3,
          useGrouping: false,
        }),
      )
    : ''
  const detail = daily ? [day, mode, time].join(separator) : mode
  const caption = daily
    ? detail
    : [mode, rule === 'zen' ? '' : spared, bestText].filter(Boolean).join(separator)
  const tags = hashtag(gameTitle) + (daily ? ' ' + hashtag(mode) : '')
  const lines = [title]
  if (daily || rule === 'zen') lines.push(detail)
  lines.push([split, bestText].join(separator))
  if (rule !== 'zen')
    lines.push(rule === 'classic' ? spared : [spared, t('critical', critical)].join(separator))
  lines.push(tags)
  const text =
    lang === 'ja' && rule === 'classic'
      ? title + 'で' + split + '\nぬいぐるみの見送り ' + saved + '回 ｜ 自己ベスト ' + best + '本\n' + tags
      : lines.join('\n')
  return { text, heading, caption }
}

export function postText(score, saved, best) {
  return shareMessage({ rule: 'classic', score, saved }, best).text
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
    url = gameURL(location, game.rule)
    const { text, heading, caption } = shareMessage(game, best)
    body = text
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
        c.fillText(gameTitle, 720, 138, 840)
      } else c.drawImage($('logo'), 370, 8, 700, 181)
      const font = 'Round, system-ui, sans-serif'
      c.font = '900 29px ' + font
      const badgeWidth = Math.min(1180, Math.max(632, Math.ceil(c.measureText(caption).width) + 82))
      const left = (card.width - badgeWidth) / 2
      const badge = c.createLinearGradient(0, 634, 0, 808)
      badge.addColorStop(0, '#fffbde')
      badge.addColorStop(1, '#ffdf97')
      c.lineWidth = 7
      c.strokeStyle = '#552714'
      c.fillStyle = badge
      c.beginPath()
      if (c.roundRect) c.roundRect(left, 638, badgeWidth, 140, 56)
      else c.rect(left, 638, badgeWidth, 140)
      c.fill()
      c.stroke()
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = '#502209'
      c.font = '900 68px ' + font
      c.fillText(heading, 720, 681, badgeWidth - 64)
      c.font = '900 29px ' + font
      c.fillText(caption, 720, 746, badgeWidth - 72)
      const file = await new Promise((resolve) => card.toBlob(resolve, 'image/png'))
      if (!file) throw Error('PNG')
      attachment = new File([file], 'maki3-' + game.score + '.png', { type: file.type })
      if (blob) URL.revokeObjectURL(blob)
      blob = URL.createObjectURL(file)
      $('saveCard').href = $('sharePicture').src = blob
      $('saveCard').download = 'maki3-' + game.score + '.png'
      $('saveCard').hidden = $('sharePicture').hidden = false
    } catch {
      $('shareStatus').textContent = t('noPicture')
    } finally {
      busy = false
    }
  }
  $('copy').onclick = async () => {
    reset()
    try {
      await navigator.clipboard.writeText(combined)
      $('shareStatus').textContent = t('copied')
    } catch {
      $('rawText').hidden = false
      $('rawText').focus()
      $('rawText').select()
      $('shareStatus').textContent = t('copySelected')
    }
  }
  $('systemShare').onclick = async () => {
    reset()
    try {
      const payload = { title: gameTitle, text: body, ...(url ? { url } : {}) }
      if (attachment && navigator.canShare?.({ ...payload, files: [attachment] }))
        payload.files = [attachment]
      await navigator.share(payload)
    } catch (err) {
      if (err.name !== 'AbortError') $('shareStatus').textContent = t('copyInstead')
    }
  }
  $('shareClose').onclick = () => dialog.close()
}
