import { FORMATS, GROUNDS, EDGE, type Slide, type Format } from "./recap-art/slide"
import { picture, wrapWords } from "./recap-art/tools"

export { FORMATS } from "./recap-art/slide"
export type { Format, Slide } from "./recap-art/slide"
export { wrapWords } from "./recap-art/tools"

/** Draws one picture in the browser. Nothing is sent anywhere. */
export const drawSlide = async (slide: Slide, format: Format, server: string): Promise<HTMLCanvasElement | null> => {
  const [width, height] = FORMATS[format]
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) return null
  const style = getComputedStyle(document.body)
  const display = style.getPropertyValue("--font-display") || style.fontFamily
  const sans = style.fontFamily
  await document.fonts.ready
  const [record, logo] = await Promise.all([picture("/3d/record-04.webp"), picture("/logo.png")])
  const { back, ink, soft, mark } = GROUNDS[slide.ground]
  const story = format === "story"
  const room = width - EDGE * 2

  context.fillStyle = back
  context.fillRect(0, 0, width, height)

  // The record is the one object on every picture. Its place depends on how much there is to read.
  const quiet = Boolean(slide.list || slide.bars)
  const size = slide.hour !== undefined ? (story ? 800 : 340) : story ? (quiet ? 760 : 1080) : quiet ? 520 : 760
  const centre = slide.hour !== undefined ? (story ? [width / 2, 560] : [width - 250, 230]) : [width - size * (quiet ? 0.12 : 0.2), size * (story ? 0.34 : 0.16)]
  context.drawImage(record, centre[0] - size / 2, centre[1] - size / 2, size, size)
  if (slide.hour !== undefined) {
    const radius = size * 0.56
    for (let hour = 0; hour < 24; hour += 1) {
      const on = hour === slide.hour
      const angle = (hour / 24) * Math.PI * 2 - Math.PI / 2
      context.strokeStyle = on ? mark : soft
      context.globalAlpha = on ? 1 : 0.4
      context.lineWidth = on ? 20 : 7
      context.lineCap = "round"
      context.beginPath()
      context.moveTo(centre[0] + Math.cos(angle) * radius, centre[1] + Math.sin(angle) * radius)
      context.lineTo(centre[0] + Math.cos(angle) * (radius + (on ? 62 : 26)), centre[1] + Math.sin(angle) * (radius + (on ? 62 : 26)))
      context.stroke()
    }
    context.globalAlpha = 1
  }

  const font = (value: string) => {
    context.font = value
    return (line: string) => context.measureText(line).width
  }
  const line = (value: string, x: number, y: number, face: string, colour: string, space: number) => {
    const shown = wrapWords(value, space, 1, font(face))[0] ?? ""
    context.fillStyle = colour
    context.fillText(shown, x, y)
  }

  // Lay the words out from the bottom up, so that they always end above the name of the server.
  let px = slide.list || slide.bars ? 84 : 128
  let big = wrapWords(slide.big, room, 9, font(`800 ${px}px ${display}`))
  while ((big.length > (quiet ? 2 : 3) || big.some((words) => words.endsWith("…"))) && px > 58) {
    px -= 6
    big = wrapWords(slide.big, room, px > 58 ? 9 : 4, font(`800 ${px}px ${display}`))
  }
  const under = slide.under ? wrapWords(slide.under, room, 3, font(`500 42px ${sans}`)) : []
  const rows = slide.list?.slice(0, story ? 10 : 5) ?? []
  const step = story ? Math.min(124, 900 / Math.max(1, rows.length)) : 94
  const chart = slide.bars ? (story ? 460 : 300) : 0
  const block = big.length * px * 1.08 + (under.length ? under.length * 56 + 26 : 0) + (rows.length ? rows.length * step + 30 : 0) + (chart ? chart + 90 : 0)
  let y = height - 220 - block
  line(slide.lead, EDGE, y - 34, `600 44px ${sans}`, mark, room)
  for (const words of big) {
    y += px * 1.08
    font(`800 ${px}px ${display}`)
    context.fillStyle = ink
    context.fillText(words, EDGE, y - px * 0.24)
  }
  if (under.length) y += 26
  for (const words of under) {
    y += 56
    font(`500 42px ${sans}`)
    context.fillStyle = soft
    context.fillText(words, EDGE, y - 14)
  }
  if (rows.length) y += 30
  rows.forEach((row, i) => {
    y += step
    line(String(i + 1), EDGE, y - 26, `800 54px ${display}`, mark, 100)
    context.textAlign = "right"
    line(row.note, width - EDGE, y - 26, `500 38px ${sans}`, soft, 230)
    context.textAlign = "left"
    line(row.name, EDGE + 112, y - 26, `600 46px ${sans}`, ink, room - 112 - 250)
  })
  if (slide.bars) {
    const bars = slide.bars
    const most = Math.max(1, ...bars.map((bar) => bar.value))
    const slot = room / bars.length
    y += 40 + chart
    bars.forEach((bar, i) => {
      const tall = (bar.value / most) * (chart - 20)
      const x = EDGE + i * slot
      context.fillStyle = bar.value === most ? mark : soft
      context.globalAlpha = bar.value === most ? 1 : 0.55
      context.beginPath()
      context.roundRect(x + 6, y - tall, slot - 12, tall, [8, 8, 0, 0])
      context.fill()
      context.globalAlpha = 1
      context.textAlign = "center"
      line(bar.name, x + slot / 2, y + 44, `500 32px ${sans}`, soft, slot)
      context.textAlign = "left"
    })
  }

  context.drawImage(logo, EDGE - 8, height - 160, 92, 92)
  line(server, EDGE + 106, height - 118, `600 38px ${sans}`, ink, room - 110)
  line("vectobeat.uplytech.de", EDGE + 106, height - 74, `500 32px ${sans}`, soft, room - 110)
  return canvas
}
