/**
 * Plays one loop like a record: the motor turns it at normal speed, a hand can hold it and pull it
 * back and forth. Runs in the audio thread (AudioWorklet), so it needs plain JavaScript.
 *
 * Messages in:  { type: "record", channels, start, length }   a new record; start and length in samples
 *               { type: "motor", on }                         start or stop, with the slur of a real motor
 *               { type: "hand", at }                          the hand holds the record at this second; null lets go
 *               { type: "needle", at }                        put the needle on this second
 * Messages out: { at, rate }                                  about 40 times a second
 */
const FASTEST = 8
const HAND_SECONDS = 0.035
const START_SECONDS = 0.18
const STOP_SECONDS = 0.12

class RecordPlayer extends AudioWorkletProcessor {
  constructor() {
    super()
    this.channels = null
    this.start = 0
    this.length = 1
    this.at = 0
    this.rate = 0
    this.motor = false
    this.hand = null
    this.told = 0
    this.port.onmessage = ({ data }) => {
      if (data.type === "record") {
        this.channels = data.channels
        this.start = data.start
        this.length = data.length
        this.at = 0
        this.rate = 0
      } else if (data.type === "motor") this.motor = data.on
      else if (data.type === "hand") this.hand = data.at === null ? null : data.at * sampleRate
      else if (data.type === "needle") this.at = data.at * sampleRate
    }
  }

  /** Cubic curve through four samples, so that slow turning does not crackle. */
  read(channel, at) {
    const place = ((at % this.length) + this.length) % this.length
    const i = Math.floor(place)
    const f = place - i
    const from = this.start + i
    const a = channel[from - 1] || 0
    const b = channel[from] || 0
    const c = channel[from + 1] || 0
    const d = channel[from + 2] || 0
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
  }

  process(_inputs, outputs) {
    const out = outputs[0]
    const frames = out[0].length
    if (!this.channels) return true
    const held = this.hand !== null
    const seconds = held ? 0.006 : this.motor ? START_SECONDS : STOP_SECONDS
    const ease = 1 - Math.exp(-1 / (seconds * sampleRate))
    for (let n = 0; n < frames; n += 1) {
      const wanted = held ? Math.max(-FASTEST, Math.min(FASTEST, (this.hand - this.at) / (HAND_SECONDS * sampleRate))) : this.motor ? 1 : 0
      this.rate += (wanted - this.rate) * ease
      this.at += this.rate
      // A record that stands still is silent; the needle does not hold the last sample.
      const loud = Math.min(1, Math.abs(this.rate) * 6)
      for (let k = 0; k < out.length; k += 1) out[k][n] = this.read(this.channels[k % this.channels.length], this.at) * loud
    }
    this.told += frames
    if (this.told >= sampleRate / 40) {
      this.told = 0
      this.port.postMessage({ at: this.at / sampleRate, rate: this.rate })
    }
    return true
  }
}

registerProcessor("record-player", RecordPlayer)
