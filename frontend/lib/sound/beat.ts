/** No more changes of brightness per second than this. WCAG 2.3.1 allows three flashes; a change is half a flash. */
export const MOST_LIGHT_CHANGES = 3

/** After how many beats the light may change: every beat, or every second or fourth one for fast music. */
export const beatsPerLight = (bpm: number) => {
  let beats = 1
  while (bpm / 60 / beats >= MOST_LIGHT_CHANGES) beats *= 2
  return beats
}

/** Which of `scenes` lights is on at this beat. */
export const lightAt = (beat: number, bpm: number, scenes: number) => Math.floor(Math.max(0, beat) / beatsPerLight(bpm)) % scenes

/** A nod: down on the beat, up in between. 0 is up, 1 is down. */
export const nodAt = (beat: number) => (1 + Math.cos(2 * Math.PI * beat)) / 2
