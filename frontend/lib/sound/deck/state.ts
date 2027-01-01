/** What the record player knows. */
import type { Tune } from "../tunes"

export const BANDS = ["bass", "voice", "treble"] as const
export type Band = (typeof BANDS)[number]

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

export const START: DeckState = { tune: null, playing: false, loading: false, failed: false, held: false, bands: { bass: 0, voice: 0, treble: 0 }, volume: 0.65 }
