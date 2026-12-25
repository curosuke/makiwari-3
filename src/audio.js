import foley from '../assets/foley.wav'

// 同梱のモノラル PCM16。斧・木の繊維・落下音を合わせた3打、置く音2種、風切り音、木片の順。
const cuts = [0, 0.6, 1.2, 1.8, 2, 2.2, 2.4, 2.6]

function decode(audio) {
  // 2.6秒分だけなので、最初の操作で同期展開。音声の読み込みを待たず最初の1打から鳴らせる。
  const bytes = atob(foley.slice(foley.indexOf(',') + 1))
  const samples = (bytes.length - 44) / 2
  const buffer = audio.createBuffer(1, samples, 32000)
  const data = buffer.getChannelData(0)
  for (let i = 0, j = 44; i < samples; i++, j += 2) {
    const word = bytes.charCodeAt(j) | (bytes.charCodeAt(j + 1) << 8)
    data[i] = (word >= 32768 ? word - 65536 : word) / 32768
  }
  return buffer
}

export default function soundBank(engine) {
  let audio,
    out,
    buffer,
    lastHit = -1,
    placement = 0,
    muted = false
  const voices = new Set()
  function enable() {
    if (!engine && !window.AudioContext) return
    if (!audio) {
      try {
        audio = engine || new AudioContext({ latencyHint: 'interactive' })
        buffer = decode(audio)
        out = audio.createGain()
        out.gain.value = muted ? 0 : 0.82
        out.connect(audio.destination)
      } catch {
        // 端末側で音声の初期化が拒否されてもゲームは続行する。
        return
      }
    }
    if (!engine && audio.state === 'suspended') audio.resume().catch(() => {})
  }

  function route(source, gain) {
    source.connect(gain).connect(out)
    voices.add(source)
    source.onended = () => {
      voices.delete(source)
      source.disconnect()
      gain.disconnect()
    }
  }

  function sample(index, at, rate, volume) {
    const src = audio.createBufferSource()
    src.buffer = buffer
    src.playbackRate.value = rate
    const gain = audio.createGain()
    gain.gain.value = volume
    route(src, gain)
    src.start(at, cuts[index], cuts[index + 1] - cuts[index])
  }

  // 短い合図だけに使い、打撃の瞬間には重ねない。
  function cue(at, from, to, duration, level) {
    const osc = audio.createOscillator()
    osc.frequency.setValueAtTime(from, at)
    osc.frequency.exponentialRampToValueAtTime(to, at + duration)
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    route(osc, gain)
    osc.start(at)
    osc.stop(at + duration)
  }

  function play(id, at = audio?.currentTime) {
    if (!out || muted || audio.state === 'closed') return
    const pitch = 0.965 + Math.random() * 0.07
    switch (id) {
      case 'swing':
      case 'oops':
        sample(5, at, pitch * 1.11, 0.82)
        break
      case 'dent':
        sample(3 + placement, at, pitch*0.75, 0.96)
        sample(6, at+0.018, pitch*0.93, 0.76)
        break
      case 'critical':
      case 'hit':
        // 連続で同じ打撃を使わず、斧が当たるフレームから再生。
        lastHit =
          lastHit < 0 ? Math.floor(Math.random() * 3) : (lastHit + 1 + Math.floor(Math.random() * 2)) % 3
        sample(lastHit, at, id==='critical'?pitch*0.88:pitch, 1)
        if (id==='critical'){
          sample(6, at+0.082, pitch*0.73, 0.61)
          sample(4, at+0.33, pitch*0.84, 0.63)
        }
        break
      case 'judge':
        placement = 1 - placement
        sample(3 + placement, at, pitch, 0.81)
        break
      case 'tap':
      case 'ready':
        sample(6, at, pitch * 1.24, 0.63)
        break
      case 'fly':
        sample(5, at, pitch * 0.86, 0.83)
        cue(at, 1070, 2140, 0.14, 0.06)
        break
      case 'miss':
        sample(3, at, pitch * 0.7, 1)
        cue(at, 239, 64, 0.45, 0.16)
        break
      case 'festival':
        for (let j = 0; j < 3; j++) {
          const t = at + 0.14 + 0.54 * j
          cue(t, 113, 46, 0.42, 0.39)
          sample(3, t, pitch * 0.64, 1)
          sample(6, t + 0.08, pitch * 1.2, 0.58)
          sample(4, t + 0.156, pitch * 0.95, 0.49)
        }
        break
    }
  }
  function mute(off) {
    muted = off
    if (!out) return
    const now = audio.currentTime
    out.gain.setTargetAtTime(off ? 0 : 0.82, now, 0.006)
    if (off) for (const source of voices) source.stop(now + 0.035)
  }
  return { enable, play, mute }
}
