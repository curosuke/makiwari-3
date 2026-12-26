import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
import { build } from 'esbuild'
const debug = process.argv.includes('--preview')
const rankTest = process.argv.includes('--rank-test')
const pages = process.argv.includes('--pages') || rankTest
const out = rankTest ? 'gallery/rank-build' : 'docs'
if (rankTest && debug) throw Error('テスト配信版とプレビューは同時に作成できません')
const publicURL = pages ? 'https://curosuke.github.io/makiwari-3/' : process.env.PUBLIC_URL
const source = (path) => read(path, 'utf8')
const data = (path, type) => 'data:' + type + ';base64,' + read(path).toString('base64')
const code = await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  loader: { '.webp': 'dataurl', '.mp3': 'dataurl', '.wav': 'dataurl' },
  write: false,
  minify: !debug,
  format: 'iife',
  target: 'es2020',
  charset: 'utf8',
  // テスト環境の通信先と公開用キーを分離。テスト版はdocsに書き出さない。
  plugins: rankTest
    ? [
        {
          name: 'rank-fixture',
          setup(b) {
            b.onLoad({ filter: /[\\/]rank-config\.mjs$/ }, () => ({
              contents:
                "export const API_ORIGIN='https://ranking.example', TURNSTILE_SITEKEY='1x00000000000000000000AA'",
            }))
          },
        },
      ]
    : [],
  define: { PREVIEW: String(debug) },
})
const js = code.outputFiles[0].text
let html = source('src/index.html'),
  css =
    source('src/style.css') +
    source('src/overlay.css') +
    source('src/share.css') +
    source('src/skin.css') +
    source('src/forest.css') +
    source('src/ranking.css') +
    source('src/lang.css')
const ui =
  html +
  source('src/app.js') +
  source('src/share.js') +
  source('src/forest.mjs') +
  source('src/lodge.js') +
  source('src/rank.mjs') +
  source('src/ranking.js') +
  ['i18n.mjs', 'lang-ui.mjs', 'lang-village.mjs', 'lang-rank.mjs']
    .map((file) => source('src/' + file))
    .join('') +
  '0123456789'
function faces(id, weight, words, name) {
  let matches = ''
  const dir = 'node_modules/@fontsource/' + id + '/'
  const points = new Set(Array.from(words).map((ch) => ch.codePointAt(0)))
  for (const match of source(dir + weight + '.css').matchAll(/@font-face [^{]*\{([^}]+)\}/g)) {
    const file = match[1].match(/url\(\.\/(.+?\.woff2)\)/)[1]
    const ranges = match[1].match(/unicode-range: (.+?);/)?.[1]
    if (!ranges) continue
    const use = ranges.split(',').some((code) => {
      const [a, b = a] = code
        .trim()
        .slice(2)
        .split('-')
        .map((n) => parseInt(n, 16))
      return [...points].some((n) => n >= a && n <= b)
    })
    if (use)
      matches +=
        '@font-face{font-family:' +
        name +
        ';font-weight:' +
        weight +
        ';font-display:swap;src:url(' +
        data(dir + file, 'font/woff2') +
        ') format("woff2");unicode-range:' +
        ranges +
        '}\n'
  }
  return matches
}
css += faces(
  'dela-gothic-one',
  400,
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÑñÛûÄä薪割り３0123456789本スタートもう一度あそび方ひと休み記録発表再開終了新今回の達成',
  'Dela',
)
css += faces('m-plus-rounded-1c', 900, ui, 'Round')
css += faces('m-plus-rounded-1c', 800, '薪割り', 'Round')
css += faces('noto-sans-sc', 900, '劈柴达人', 'NotoSC')
css += faces('noto-sans-tc', 900, '劈柴達人', 'NotoTC')
css += faces('noto-sans-kr', 900, '장작패기', 'NotoKR')
const license = [
  'three',
  '@fontsource/noto-sans-sc',
  '@fontsource/noto-sans-tc',
  '@fontsource/noto-sans-kr',
  '@fontsource/dela-gothic-one',
  '@fontsource/m-plus-rounded-1c',
]
  .map((d) => d + '\n' + source('node_modules/' + d + '/LICENSE'))
  .join('\n\n')
if (publicURL) {
  const url = new URL(publicURL)
  if (url.protocol !== 'https:' || url.search || url.hash || url.username || url.password)
    throw Error('公開用HTTPS URLを指定してください')
  html = html.replace(
    '<!--PUBLIC_META-->',
    [
      '<meta property="og:url" content="' + url.href + '">',
      '<meta property="og:image" content="' + new URL('cover.png?v=4', url).href + '">',
      '<meta name="twitter:card" content="summary_large_image">',
    ].join('\n'),
  )
}
const doc = html
  .replace('/*STYLE*/', () => css)
  .replace('/*CODE*/', () => js.replaceAll('</script', '<\\/script'))
  .replace(
    '<!--LICENSE-->',
    () =>
      '<template id="credits">' + license.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</template>',
  )
  .replace('DEFAULTLOOK', () => data('assets/look-classic.webp', 'image/webp'))
  .replace('FORESTLOOK', () => data('assets/look-real.webp', 'image/webp'))
  .replace('LAKEMOBILE', () => data('assets/lake-tall.webp', 'image/webp'))
  .replace('LAKEDESK', () => data('assets/lake.webp', 'image/webp'))
mkdirSync('dist', { recursive: true })
if (!rankTest) write(debug ? 'preview.html' : 'dist/index.html', doc)
if (pages && !debug) {
  // 公開版は選択中の風景・描画方式のデータだけを読み込む。dist 版は単一ファイルを維持。
  mkdirSync(out + '/media', { recursive: true })
  let web = doc
  for (const name of ['lake', 'lake-tall', 'forest', 'forest-tall', 'cedar', 'poses', 'forest-poses']) {
    const file = name + '.webp'
    const bytes = read('assets/' + file)
    const embedded = 'data:image/webp;base64,' + bytes.toString('base64')
    if (!web.includes(embedded)) throw Error('画像を確認してください ' + file)
    const path = 'media/' + file
    write(out + '/' + path, bytes)
    web = web.replaceAll(embedded, path + '?v=' + bytes.length)
  }
  write(out + '/index.html', web)
  console.log('公開用 HTML', Math.round(Buffer.byteLength(web) / 1024), 'KiB')
  write(out + '/.nojekyll', '')
}
console.log('ビルド完了', Math.round(Buffer.byteLength(doc) / 1024) + ' KiB')
