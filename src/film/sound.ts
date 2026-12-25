import type { Crossing } from './settings'

/** The sound of the ship. The browser makes all of it, so there are no files to download. */
export class Sound {
  private readonly output: GainNode
  private readonly wind: GainNode

  constructor(private readonly context: AudioContext) {
    this.output = context.createGain()
    this.wind = context.createGain()
    const { output } = this
    output.gain.setValueAtTime(0, context.currentTime)
    output.gain.linearRampToValueAtTime(0.5, context.currentTime + 2)
    output.connect(context.destination)

    // The engines: two low notes that are almost the same, and air behind them.
    for (const [note, volume] of [
      [43, 0.22],
      [43.6, 0.2],
      [86.5, 0.05],
    ] as const) {
      this.tone('sawtooth', note, volume, 130).start()
    }
    const air = this.noise(4, true)
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 320
    air.connect(filter).connect(this.wind).connect(output)
    this.wind.gain.value = 0.12
    air.start()
  }

  /** A storm makes the air louder. */
  storm(power: number): void {
    this.wind.gain.setTargetAtTime(0.12 + power * 0.5, this.context.currentTime, 1.5)
  }

  click(): void {
    const { context } = this
    const noise = this.noise(0.03, false)
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 2400
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.9, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.03)
    noise.connect(filter).connect(gain).connect(this.output)
    noise.start()
  }

  cross(crossing: Crossing): void {
    const { context } = this
    const now = context.currentTime
    if (crossing === 'jump') {
      const engine = this.tone('sawtooth', 50, 0.0001, 900)
      const { oscillator, gain } = engine
      gain.gain.exponentialRampToValueAtTime(0.5, now + 2.6)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 4)
      oscillator.frequency.exponentialRampToValueAtTime(420, now + 2.7)
      oscillator.frequency.exponentialRampToValueAtTime(38, now + 3.6)
      engine.start(4.2)
      return
    }
    const beeps = crossing === 'quiet' ? 2 : 4
    for (let i = 0; i < beeps; i++) {
      const at = now + i * 0.4545
      const beep = this.tone('square', crossing === 'quiet' ? 880 : i % 2 ? 494 : 587, 0, 1800)
      beep.gain.gain.setValueAtTime(crossing === 'quiet' ? 0.05 : 0.16, at)
      beep.gain.gain.setTargetAtTime(0, at + 0.18, 0.04)
      beep.start(i * 0.4545 + 0.6)
    }
  }

  close(): void {
    this.output.gain.setTargetAtTime(0, this.context.currentTime, 0.15)
    setTimeout(() => this.context.close(), 700)
  }

  private tone(type: OscillatorType, note: number, volume: number, cut: number) {
    const { context } = this
    const oscillator = context.createOscillator()
    oscillator.type = type
    oscillator.frequency.value = note
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = cut
    const gain = context.createGain()
    gain.gain.value = volume
    oscillator.connect(filter).connect(gain).connect(this.output)
    return {
      oscillator,
      gain,
      start: (seconds?: number) => {
        oscillator.start()
        if (seconds) oscillator.stop(context.currentTime + seconds)
      },
    }
  }

  private noise(seconds: number, loop: boolean): AudioBufferSourceNode {
    const { context } = this
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = loop
    return source
  }
}
