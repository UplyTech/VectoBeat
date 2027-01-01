/** Builds the way of the sound. */
import type { Band } from "./state"

export type Machine = { context: AudioContext; node: AudioWorkletNode; filters: Record<Band, BiquadFilterNode>; gain: GainNode; meter: AnalyserNode }

/** The way of the sound: record, three faders, volume and a limit at the top. */
export const buildMachine = async (onPlace: (place: { at: number; rate: number }) => void): Promise<Machine> => {
  const context = new AudioContext()
  await context.audioWorklet.addModule("/audio/record-player.js")
  const node = new AudioWorkletNode(context, "record-player", { numberOfInputs: 0, outputChannelCount: [2] })
  node.port.onmessage = ({ data }) => {
    onPlace(data)
  }
  const filter = (type: BiquadFilterType, frequency: number) => new BiquadFilterNode(context, { type, frequency, Q: type === "peaking" ? 0.6 : 0.7 })
  const filters = { bass: filter("lowshelf", 170), voice: filter("peaking", 1500), treble: filter("highshelf", 4500) }
  const gain = new GainNode(context, { gain: 0 })
  const limiter = new DynamicsCompressorNode(context, { threshold: -8, knee: 4, ratio: 16, attack: 0.003, release: 0.15 })
  const meter = new AnalyserNode(context, { fftSize: 512, smoothingTimeConstant: 0.72 })
  node.connect(filters.bass).connect(filters.voice).connect(filters.treble).connect(gain).connect(limiter).connect(meter).connect(context.destination)
  return { context, node, filters, gain, meter }
}

/** Loudness in `count` steps from low to high, each 0 to 1. */
export const loudness = (bins: Uint8Array, count: number) => {
  const from = Math.log(1)
  const to = Math.log(bins.length * 0.7)
  return Array.from({ length: count }, (_, i) => {
    const a = Math.floor(Math.exp(from + ((to - from) * i) / count))
    const b = Math.max(a + 1, Math.floor(Math.exp(from + ((to - from) * (i + 1)) / count)))
    let most = 0
    for (let k = a; k < b; k += 1) most = Math.max(most, bins[k])
    // Low notes are always the strongest. The display evens that out, or its left side would stand still.
    return (most / 255) ** (2.6 - (1.4 * i) / count)
  })
}
