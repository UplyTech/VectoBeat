/** Timing of the recap film, in seconds. */
export const SLIDE_SECONDS = 3.6
export const CHANGE_SECONDS = 0.5
/** The last picture stays a little longer, so that the name of the server can be read. */
export const END_SECONDS = 1.2

export const filmSeconds = (slides: number) => slides * SLIDE_SECONDS + END_SECONDS

const ease = (share: number) => 1 - (1 - share) ** 3

/** What is on the film at this moment: the picture, how far it is, and how far the next one has slid over it. */
export const frameAt = (seconds: number, slides: number) => {
  const index = Math.min(slides - 1, Math.max(0, Math.floor(seconds / SLIDE_SECONDS)))
  const into = seconds - index * SLIDE_SECONDS
  const last = index === slides - 1
  const left = SLIDE_SECONDS - into
  return {
    index,
    share: Math.min(1, into / (last ? SLIDE_SECONDS + END_SECONDS : SLIDE_SECONDS)),
    over: last || left >= CHANGE_SECONDS ? 0 : ease(1 - left / CHANGE_SECONDS),
  }
}

/** Loudness of the music: a short start, a soft end. */
export const loudnessAt = (seconds: number, total: number) => Math.max(0, Math.min(1, seconds / 0.3, (total - seconds) / 1.6))

const KINDS = [
  { type: "video/mp4;codecs=avc1.42E01F,mp4a.40.2", ending: "mp4" },
  { type: "video/mp4;codecs=avc1.42E01F,opus", ending: "mp4" },
  { type: "video/webm;codecs=vp9,opus", ending: "webm" },
  { type: "video/webm", ending: "webm" },
  { type: "video/mp4", ending: "mp4" },
] as const

/** H.264 first, because every phone and Discord show it. An MP4 of unknown content comes last: it may hold something that iPhones do not play. */
export const filmKind = (supported: (_type: string) => boolean) => KINDS.find((kind) => supported(kind.type)) ?? null
