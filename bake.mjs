// 既存の立体・光源・動作から、WebGLが無効な端末向けのコマを生成する。
import { build } from 'esbuild'
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const bundle = await build({
  entryPoints: ['src/bake.js'],
  bundle: true,
  loader: { '.webp': 'dataurl' },
  write: false,
  format: 'iife',
  globalName: 'frames',
})
const browser = await chromium.launch({
  headless: true,
  channel: process.env.BROWSER || 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
})
try {
  const page = await browser.newPage()
  page.on('console', (m) => console.log(m.text().slice(0, 200)))
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const real = process.argv.includes('--real')
  const base = real ? 'assets/forest-poses' : 'assets/poses'
  const { sheet, rects } = await page.evaluate((flag) => frames.bake(flag), real)
  if (!sheet.startsWith('data:image/webp;')) throw Error('WebPの生成に失敗しました')
  const buffer = Buffer.from(sheet.split(',')[1], 'base64')
  writeFileSync(base + '.webp', buffer)
  writeFileSync(
    base + '.json',
    JSON.stringify(rects, (_, v) => (typeof v === 'number' ? +v.toFixed(5) : v)) + '\n',
  )
  console.log(Object.keys(rects).length + ' コマ / ' + Math.round(buffer.length / 1024) + ' KiB')
} finally {
  await browser.close()
}
