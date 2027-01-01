import { inLoop } from "./spin"
import { LEAD, loopSeconds, tuneById, tuneFile, type TuneId } from "./tunes"
import { START, BANDS, type DeckState, type Band } from "./deck/state"
import { buildMachine, loudness, type Machine } from "./deck/machine"
import { BAND_DECIBELS, LOUDEST } from "./deck/shared"

export { BAND_DECIBELS } from "./deck/shared"

export { BANDS } from "./deck/state"
export type { Band, DeckState } from "./deck/state"

/**
 * The one record player of the website. The chat on the home page, the record, the mixing desk and the living
 * room all look at it, so there is never a second song. It loads nothing and makes no sound before `play`.
 */
class Deck {
  private state = START
  private listeners = new Set<() => void>()
  private machine: Promise<Machine> | null = null
  private ready: Machine | null = null
  private records = new Map<TuneId, AudioBuffer>()
  private last = { at: 0, rate: 0, when: 0 }
  private hand: number | null = null
  private wish = 0
  private bins: Uint8Array<ArrayBuffer> | null = null

  subscribe = (listen: () => void) => {
    this.listeners.add(listen)
    return () => void this.listeners.delete(listen)
  }
  get = () => this.state
  getServer = () => START

  private set(change: Partial<DeckState>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((listen) => listen())
  }

  private build = async (): Promise<Machine> => {
    this.ready = await buildMachine((place) => {
      this.last = { ...place, when: performance.now() }
    })
    for (const band of BANDS) this.turn(band, this.state.bands[band])
    this.setVolume(this.state.volume)
    return this.ready
  }

  /** Needs a click or a tap, as every browser wants it. */
  async play(id: TuneId) {
    const tune = tuneById(id)
    if (!tune) return
    const mine = ++this.wish
    if (this.state.tune === tune && this.records.has(id)) return this.resume()
    this.ready?.node.port.postMessage({ type: "motor", on: false })
    this.set({ tune, playing: true, loading: true, failed: false })
    try {
      this.machine ??= this.build()
      const { context, node } = await this.machine
      void context.resume()
      if (!this.records.has(id)) {
        const answer = await fetch(tuneFile(id))
        if (!answer.ok) throw new Error(`${tuneFile(id)}: ${answer.status}`)
        this.records.set(id, await context.decodeAudioData(await answer.arrayBuffer()))
      }
      // Somebody has chosen another tune or pressed stop in the meantime.
      if (mine !== this.wish) return
      const record = this.records.get(id)!
      const channels = Array.from({ length: record.numberOfChannels }, (_, k) => record.getChannelData(k).slice())
      node.port.postMessage({ type: "record", channels, start: Math.round(LEAD * 0.5 * record.sampleRate), length: Math.round(loopSeconds(tune) * record.sampleRate) }, channels.map((channel) => channel.buffer))
      node.port.postMessage({ type: "motor", on: this.state.playing })
      this.last = { at: 0, rate: 0, when: performance.now() }
      this.set({ loading: false })
    } catch (error) {
      console.error("[VectoBeat] The sample tune does not play:", error)
      this.machine = this.ready ? this.machine : null
      if (mine === this.wish) this.set({ loading: false, playing: false, failed: true })
    }
  }

  resume() {
    if (!this.state.tune) return
    void this.ready?.context.resume()
    this.ready?.node.port.postMessage({ type: "motor", on: true })
    this.set({ playing: true })
  }
  pause() {
    this.ready?.node.port.postMessage({ type: "motor", on: false })
    if (this.state.playing) this.set({ playing: false })
  }
  stop() {
    this.wish += 1
    this.letGo()
    this.pause()
    if (this.state.tune) this.set({ tune: null, loading: false })
  }

  /** A finger only counts as a gesture once it is lifted, so the sound may have to be woken up then. */
  wake() {
    if (this.state.tune) void this.ready?.context.resume()
  }

  /** The hand is on the record and moves it by `seconds`. */
  move(seconds: number) {
    if (this.hand === null) {
      this.hand = this.now()
      this.set({ held: true })
    }
    this.hand += seconds
    this.ready?.node.port.postMessage({ type: "hand", at: this.hand })
  }
  letGo() {
    if (this.hand === null) return
    this.hand = null
    this.ready?.node.port.postMessage({ type: "hand", at: null })
    this.set({ held: false })
  }

  turn(band: Band, value: number) {
    this.ready?.filters[band].gain.setTargetAtTime(value * BAND_DECIBELS, this.ready.context.currentTime, 0.02)
    this.set({ bands: { ...this.state.bands, [band]: value } })
  }
  setVolume(volume: number) {
    this.ready?.gain.gain.setTargetAtTime(volume ** 1.6 * LOUDEST, this.ready.context.currentTime, 0.02)
    this.set({ volume })
  }

  /** Seconds since the start of the record. Also counts beyond the end of the loop, and below zero. */
  now() {
    const { at, rate, when } = this.last
    return when ? at + rate * Math.min(0.1, (performance.now() - when) / 1000) : 0
  }
  /** How fast the record turns: 1 is normal, below zero is backwards. */
  speed = () => (this.state.tune ? this.last.rate : 0)
  /** Beats since the start of the loop. */
  beat() {
    const { tune } = this.state
    return tune ? (inLoop(this.now(), loopSeconds(tune)) * tune.bpm) / 60 : 0
  }
  /** Loudness in `count` steps from low to high, each 0 to 1. */
  levels(count: number) {
    const meter = this.ready?.meter
    if (!meter) return new Array<number>(count).fill(0)
    this.bins ??= new Uint8Array(meter.frequencyBinCount)
    meter.getByteFrequencyData(this.bins)
    return loudness(this.bins, count)
  }
}

export const deck = new Deck()
