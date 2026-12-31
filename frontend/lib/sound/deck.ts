import { inLoop } from "./spin"
import { LEAD, loopSeconds, tuneById, tuneFile, type Tune, type TuneId } from "./tunes"

export const BANDS = ["bass", "voice", "treble"] as const
export type Band = (typeof BANDS)[number]
/** The middle of a fader changes nothing, the ends are this many decibels away. */
export const BAND_DECIBELS = 14
/** Everything of the volume fader is loud enough to notice and the top is not frightening. */
const LOUDEST = 0.9

export type DeckState = {
  tune: Tune | null
  playing: boolean
  loading: boolean
  /** The browser cannot play it or the file did not arrive. */
  failed: boolean
  held: boolean
  bands: Record<Band, number>
  volume: number
}

const START: DeckState = { tune: null, playing: false, loading: false, failed: false, held: false, bands: { bass: 0, voice: 0, treble: 0 }, volume: 0.65 }

type Machine = { context: AudioContext; node: AudioWorkletNode; filters: Record<Band, BiquadFilterNode>; gain: GainNode; meter: AnalyserNode }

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
    const context = new AudioContext()
    await context.audioWorklet.addModule("/audio/record-player.js")
    const node = new AudioWorkletNode(context, "record-player", { numberOfInputs: 0, outputChannelCount: [2] })
    node.port.onmessage = ({ data }) => {
      this.last = { ...data, when: performance.now() }
    }
    const filter = (type: BiquadFilterType, frequency: number) => new BiquadFilterNode(context, { type, frequency, Q: type === "peaking" ? 0.6 : 0.7 })
    const filters = { bass: filter("lowshelf", 170), voice: filter("peaking", 1500), treble: filter("highshelf", 4500) }
    const gain = new GainNode(context, { gain: 0 })
    const limiter = new DynamicsCompressorNode(context, { threshold: -8, knee: 4, ratio: 16, attack: 0.003, release: 0.15 })
    const meter = new AnalyserNode(context, { fftSize: 512, smoothingTimeConstant: 0.72 })
    node.connect(filters.bass).connect(filters.voice).connect(filters.treble).connect(gain).connect(limiter).connect(meter).connect(context.destination)
    this.ready = { context, node, filters, gain, meter }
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
    const from = Math.log(1)
    const to = Math.log(this.bins.length * 0.7)
    return Array.from({ length: count }, (_, i) => {
      const a = Math.floor(Math.exp(from + ((to - from) * i) / count))
      const b = Math.max(a + 1, Math.floor(Math.exp(from + ((to - from) * (i + 1)) / count)))
      let most = 0
      for (let k = a; k < b; k += 1) most = Math.max(most, this.bins![k])
      // Low notes are always the strongest. The display evens that out, or its left side would stand still.
      return (most / 255) ** (2.6 - (1.4 * i) / count)
    })
  }
}

export const deck = new Deck()
