import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
const folder = 'render',
  fps = 30
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => console.error(e))
  p.setDefaultTimeout(100000)
  await p.goto(pathToFileURL('preview.html').href, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => window.qa)
  await p.evaluate(() => {
    qa.freeze()
    document.getElementById('party').style.animation = 'none'
  })
  let score = 97,
    n = 0
  const sounds = []
  const part = async (phase, kind, len) => {
    if (phase === 'hit') score++
    if (phase !== 'title') sounds.push([n / fps, phase])
    for (let i = 0; i < len; i++) {
      await p.evaluate(
        ([phase, kind, i, score, n, fps]) => {
          Object.assign(qa.g, {
            score: phase === 'title' ? 0 : score,
            limit: 420,
            times: [300],
            wrongTime: 300,
            miss: phase === 'miss' ? 'plush' : '',
          })
          qa.show(phase, kind, (1000 * i) / fps, 1.38 + n / fps)
          document.getElementById('record').textContent = phase === 'title' ? 0 : score
          document.getElementById('party').style.transform = 'scale(' + Math.min(1, 0.74 + 0.045 * i) + ')'
        },
        [phase, kind, i, score, n, fps],
      )
      await p.screenshot({ path: folder + '/frame' + String(n).padStart(4, '0') + '.png' })
      n++
    }
    console.log(n, phase, kind)
  }
  await part('title', 'log', 25)
  if (process.argv.includes('--skins')) {
    await p.locator('#skin').click()
    await p.locator('[data-look="real"]').click()
    await p.locator('#loading').waitFor({ state: 'hidden' })
    await part('title', 'log', 36)
    await part('ready', 'log', 19)
  }
  for (const [kind, decision] of [
    ['log', 'hit'],
    ['blue', 'wait'],
    ['bear', 'wait'],
    ['woodBear', 'hit'],
    ['log', 'hit'],
    ['woodBird', 'hit'],
    ['bear', 'miss'],
  ]) {
    await part('feed', kind, 6)
    await part('judge', kind, decision === 'wait' ? 13 : 9)
    if (decision === 'wait') {
      await part('fly', kind, 11)
      continue
    }
    await part(decision === 'miss' ? 'oops' : 'swing', kind, 3)
    await part(decision, kind, decision === 'miss' ? 34 : 10)
    if (score === 100) await part('festival', kind, 81)
  }
  const script = await build({
    entryPoints: ['src/audio.js'],
    loader: { '.wav': 'dataurl' },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'sfx',
  })
  await p.addScriptTag({ content: script.outputFiles[0].text })
  const bytes = await p.evaluate(
    async ({ n, sounds, fps }) => {
      const engine = new OfflineAudioContext(1, Math.ceil((n / fps) * 44100), 44100)
      const bank = window.sfx.default(engine)
      bank.enable()
      for (const [t, id] of sounds) bank.play(id, t)
      const result = await engine.startRendering(),
        pcm = new Uint8Array(result.getChannelData(0).buffer)
      let base = ''
      for (let i = 0; i < pcm.length; i += 16384) base += String.fromCharCode(...pcm.subarray(i, i + 16384))
      return btoa(base)
    },
    { n, sounds, fps },
  )
  writeFileSync(folder + '/foley.f32', Buffer.from(bytes, 'base64'))
} finally {
  await browser.close()
}
