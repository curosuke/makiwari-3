// 短い打音、裂ける繊維、木の共鳴を重ねる。音声ファイルやネットワークは不要。
export default function soundBank() {
  let audio, out, noise
  function enable() {
    if (!window.AudioContext) return
    if (!audio) {
      audio = new AudioContext({latencyHint:'interactive'})
      out = audio.createGain()
      out.gain.value = 0.48
      out.connect(audio.destination)
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const buf = noise.getChannelData(0)
      for (let i = 0; i < buf.length; i++) buf[i] = 2 * Math.random() - 1
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  }
  function tone(f0, f1, duration, level, delay = 0, kind = 'sine') {
    const osc = audio.createOscillator(),
      t = audio.currentTime + delay
    osc.type = kind
    osc.frequency.setValueAtTime(f0, t)
    osc.frequency.exponentialRampToValueAtTime(f1, t + duration)
    env(osc, t, duration, level, 0.003)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }
  function env(node, t, dt, level, attack) {
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(level, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dt)
    node.connect(gain).connect(out)
  }
  function puff(f0, f1, duration, level, delay = 0, attack = 0.004) {
    const s = audio.createBufferSource(),
      bp = audio.createBiquadFilter(),
      t = audio.currentTime + delay
    s.buffer = noise
    bp.type = 'bandpass'
    bp.Q.value = 0.85
    bp.frequency.setValueAtTime(f0, t)
    bp.frequency.exponentialRampToValueAtTime(f1, t + duration)
    s.connect(bp)
    env(bp, t, duration, level, attack)
    s.start(t, Math.random() * 0.55, duration + 0.01)
  }
  function play(id) {
    if (!audio || audio.state === 'closed') return
    const v = 0.945 + 0.11 * Math.random()
    if (id === 'swing') puff(580, 2700, 0.135, 0.32, 0, 0.064)
    if (id === 'hit') {
      puff(3200, 500, 0.086, 1.08)
      tone(192 * v, 69, 0.23, 0.84)
      tone(590 * v, 340, 0.13, 0.36, 0.004, 'triangle')
      tone(910 * v, 845, 0.15, 0.1)
      for (let i = 0; i < 8; i++)
        puff(4200 * v, 1450, 0.038, 0.51 - i * 0.052, 0.009 + i * 0.011 + Math.random() * 0.007)
      for (let i = 0; i < 2; i++) {
        const start = 0.213 + i * 0.041
        tone((239 + i * 109) * v, 131, 0.107, 0.18, start)
        puff(2200, 850, 0.065, 0.15, start)
      }
    }
    if (id === 'judge') {
      tone(164 * v, 87, 0.163, 0.36)
      tone(315, 190, 0.084, 0.24)
      puff(990, 380, 0.091, 0.26)
    }
    if (id === 'fly') {
      tone(1630, 2940, 0.126, 0.11)
      tone(1970, 2450, 0.093, 0.08, 0.097)
      puff(1200, 640, 0.13, 0.18)
      puff(1550, 850, 0.144, 0.11, 0.102)
    }
    if (id === 'oops') puff(890, 2900, 0.138, 0.32, 0, 0.06)
    if (id === 'festival') {
      for (let j = 0; j < 3; j++) {
        const time = 0.14 + 0.54 * j
        tone(108, 52, 0.41, 0.7, time)
        puff(910, 212, 0.43, 0.51, time)
        for (let k = 0; k < 16; k++) puff(4900, 900, 0.085, 0.14, time + 0.08 + Math.random() * 0.44)
      }
    }
    if (id === 'miss') {
      tone(292, 78, 0.44, 0.51, 0, 'triangle')
      tone(233, 64, 0.38, 0.27, 0.028, 'triangle')
    }
    if (id === 'ready' || id === 'tap') {
      tone(410, 730, 0.103, 0.28)
      puff(2300, 1200, 0.06, 0.15)
    }
  }
  return {
    enable,
    play,
    mute: (off) => {
      if (out) out.gain.setTargetAtTime(off ? 0 : 0.48, audio.currentTime, 0.012)
    },
  }
}
