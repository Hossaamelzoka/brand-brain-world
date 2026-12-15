import { useGame } from './store'

let ctx: AudioContext | null = null
let master: GainNode | null = null

function ac() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.5
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

const muted = () => useGame.getState().muted

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number) {
  if (muted()) return
  const c = ac()
  const t = c.currentTime + delay
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master!)
  o.start(t)
  o.stop(t + dur + 0.05)
}

function noise(dur: number, vol: number, freq: number, q = 1) {
  if (muted()) return
  const c = ac()
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  const g = c.createGain()
  g.gain.value = vol
  src.connect(f).connect(g).connect(master!)
  src.start()
}

export const sfx = {
  unlock: () => ac(),
  step: () => noise(0.07, 0.18, 900 + Math.random() * 400, 2.5),
  jump: () => {
    noise(0.25, 0.25, 1600, 0.8)
    tone(320, 0.2, 'sine', 0.06, 0, 620)
  },
  land: () => noise(0.12, 0.25, 500, 1.2),
  shimmer: () => {
    ;[880, 1108, 1318, 1760].forEach((f, i) => tone(f, 0.5, 'sine', 0.05, i * 0.05))
  },
  open: () => {
    tone(523, 0.25, 'triangle', 0.08)
    tone(784, 0.35, 'triangle', 0.06, 0.08)
  },
  wrong: () => tone(220, 0.3, 'triangle', 0.08, 0, 160),
  stamp: () => {
    noise(0.15, 0.4, 300, 0.7)
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 1.1, 'triangle', 0.07, 0.08))
  },
  victory: () => {
    const seq = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5]
    seq.forEach((f, i) => tone(f, 0.6, 'triangle', 0.08, i * 0.13))
  },
}
