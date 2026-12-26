// Translation columns have the same order in every module. No DOM is required for replay.
export const languages = [
  ['ja', '日本語'],
  ['en', 'English'],
  ['zh-CN', '简体中文'],
  ['zh-TW', '繁體中文'],
  ['ko', '한국어'],
  ['es', 'Español'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['pt-BR', 'Português (BR)'],
]
export function resolveLanguage(value) {
  if (typeof value !== 'string') return null
  const code = value.replaceAll('_', '-').toLowerCase()
  const base = code.split('-')[0]
  if (base === 'zh') return /-(hant|tw|hk|mo)\b/.test(code) ? 'zh-TW' : 'zh-CN'
  if (base === 'pt') return 'pt-BR'
  return languages.find(([key]) => key === base)?.[0] || null
}
function initial() {
  if (typeof document === 'undefined') return 'ja'
  const override = resolveLanguage(new URL(location.href).searchParams.get('lang'))
  if (override) return override
  try {
    const saved = resolveLanguage(localStorage.getItem('maki3.lang'))
    if (saved) return saved
  } catch {}
  for (const item of navigator.languages || [navigator.language]) {
    const locale = resolveLanguage(item)
    if (locale) return locale
  }
  return 'en'
}
export const lang = initial()
const column = languages.findIndex(([code]) => code === lang)
export function dict(table) {
  for (const [id, row] of Object.entries(table)) {
    if (row.length !== languages.length || typeof row[column] !== 'string') throw Error('Translation: ' + id)
  }
  return (key, ...args) => {
    const text = table[key]?.[column]
    if (text === undefined) throw Error('Unknown translation: ' + key)
    return args.length ? text.replace(/\{(\d+)\}/g, (_, i) => String(args[i])) : text
  }
}
const mode = dict({
  title: [
    '薪割り３',
    'Log Splitter 3',
    '劈柴达人３',
    '劈柴達人３',
    '장작 패기 3',
    'Leñador 3',
    'Bûcheron 3',
    'Holzfäller 3',
    'Lenhador 3',
  ],
  adventure: [
    '薪割り３',
    'Adventure',
    '劈柴达人３',
    '劈柴達人３',
    '장작 패기 3',
    'Aventura',
    'Aventure',
    'Abenteuer',
    'Aventura',
  ],
  daily: [
    '今日の100本',
    'Daily 100',
    '每日100根',
    '每日100根',
    '오늘의 100개',
    '100 al día',
    'Défi 100',
    'Tages-100',
    '100 por dia',
  ],
  zen: ['無心モード', 'Zen', '禅模式', '禪模式', '힐링 모드', 'Zen', 'Zen', 'Zen', 'Zen'],
  classic: ['クラシック', 'Classic', '经典', '經典', '클래식', 'Clásico', 'Classique', 'Klassik', 'Clássico'],
})
export const gameTitle = mode('title')
export const modes = {
  three: mode('adventure'),
  classic: mode('classic'),
  daily: mode('daily'),
  zen: mode('zen'),
}
