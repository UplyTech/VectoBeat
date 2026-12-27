import { filmKind, filmSeconds, frameAt, loudnessAt } from "@/lib/film-timeline"
import { LEAD, loopSeconds, tuneById, tuneFile } from "@/lib/sound/tunes"

const WIDTH = 720
const HEIGHT = 1280
const FRAMES = 30
const TUNE = "last-train"

export const canFilm = () =>
  typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function" && filmKind((type) => MediaRecorder.isTypeSupported(type)) !== null

/**
 * Records the pictures of a recap as an upright film with our own music. Everything happens in this browser,
 * nothing is uploaded. Recording takes as long as the film; it waits while the tab is in the background.
 */
export const recordFilm = async (pictures: HTMLCanvasElement[], onProgress: (_share: number) => void, signal: AbortSignal): Promise<{ film: Blob; ending: string }> => {
  const kind = filmKind((type) => MediaRecorder.isTypeSupported(type))
  if (!kind) throw new Error("this browser cannot record films")
  const tune = tuneById(TUNE)!
  const audio = new AudioContext()
  try {
    const answer = await fetch(tuneFile(tune.id), { signal })
    if (!answer.ok) throw new Error(`music: ${answer.status}`)
    const record = await audio.decodeAudioData(await answer.arrayBuffer())
    const start = LEAD / 2
    const player = new AudioBufferSourceNode(audio, { buffer: record, loop: true, loopStart: start, loopEnd: start + loopSeconds(tune) })
    const gain = new GainNode(audio, { gain: 0 })
    const sound = new MediaStreamAudioDestinationNode(audio)
    player.connect(gain).connect(sound)

    const canvas = document.createElement("canvas")
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const context = canvas.getContext("2d", { alpha: false })!
    const total = filmSeconds(pictures.length)
    const draw = (seconds: number) => {
      const { index, share, over } = frameAt(seconds, pictures.length)
      const zoom = 1 + share * 0.035
      context.drawImage(pictures[index], (WIDTH * (1 - zoom)) / 2, (HEIGHT * (1 - zoom)) / 2, WIDTH * zoom, HEIGHT * zoom)
      if (!over) return
      const x = WIDTH * (1 - over)
      // Like one record sleeve pushed over the other, with its orange spine.
      context.drawImage(pictures[index + 1], x, 0, WIDTH, HEIGHT)
      context.fillStyle = "#ff8a1e"
      context.fillRect(x - 8, 0, 8, HEIGHT)
    }
    draw(0)

    const recorder = new MediaRecorder(new MediaStream([...canvas.captureStream(FRAMES).getVideoTracks(), ...sound.stream.getAudioTracks()]), { mimeType: kind.type, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 128_000 })
    const parts: Blob[] = []
    recorder.ondataavailable = ({ data }) => data.size && parts.push(data)
    await audio.resume()

    return await new Promise((resolve, reject) => {
      let raf = 0
      const began = audio.currentTime
      const finish = () => {
        window.cancelAnimationFrame(raf)
        document.removeEventListener("visibilitychange", wait)
        signal.removeEventListener("abort", stop)
      }
      const stop = () => {
        finish()
        if (recorder.state !== "inactive") recorder.stop()
        reject(signal.reason)
      }
      // In the background no picture is drawn, so clock, music and recording rest as well.
      const wait = () => {
        if (document.hidden) {
          void audio.suspend()
          if (recorder.state === "recording") recorder.pause()
        } else {
          void audio.resume()
          if (recorder.state === "paused") recorder.resume()
        }
      }
      const tick = () => {
        const seconds = audio.currentTime - began
        gain.gain.value = loudnessAt(seconds, total) * 0.9
        draw(Math.min(seconds, total))
        onProgress(Math.min(1, seconds / total))
        if (seconds >= total) {
          finish()
          recorder.stop()
        } else raf = window.requestAnimationFrame(tick)
      }
      recorder.onstop = () => !signal.aborted && resolve({ film: new Blob(parts, { type: kind.type.split(";")[0] }), ending: kind.ending })
      recorder.onerror = () => {
        finish()
        reject(new Error("recording failed"))
      }
      signal.addEventListener("abort", stop, { once: true })
      document.addEventListener("visibilitychange", wait)
      player.start(0, start)
      recorder.start(1000)
      raf = window.requestAnimationFrame(tick)
    })
  } finally {
    void audio.close()
  }
}
