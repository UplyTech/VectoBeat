/** Colours for the light show, read from the pixels of a cover. */
export type Rgb = [number, number, number]

const css = ([r, g, b]: Rgb) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`
const far = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
/** Closer than this, two colours look like one on a wall. */
const APART = 70

/** Light needs strength: dark colours are lifted until their strongest channel is bright. */
const asLight = (colour: Rgb): Rgb => {
  const most = Math.max(...colour, 1)
  const lift = Math.max(1, 200 / most)
  return colour.map((value) => Math.min(255, value * lift)) as Rgb
}

/** Up to three clearly different, colourful colours of a picture (RGBA, any size), the most frequent first. */
export const paletteOf = (data: Uint8ClampedArray | number[], count = 3): string[] => {
  const groups = new Map<string, { sum: Rgb; weight: number }>()
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
    const weight = (Math.max(r, g, b) - Math.min(r, g, b)) ** 1.5
    if (weight < 180) continue // grey, black and white make no coloured light
    const key = [r, g, b].map((value) => value >> 6).join()
    const group = groups.get(key) ?? { sum: [0, 0, 0] as Rgb, weight: 0 }
    group.sum = [group.sum[0] + r * weight, group.sum[1] + g * weight, group.sum[2] + b * weight]
    group.weight += weight
    groups.set(key, group)
  }
  const found: Rgb[] = []
  for (const { sum, weight } of [...groups.values()].sort((a, b) => b.weight - a.weight)) {
    const colour = asLight(sum.map((value) => value / weight) as Rgb)
    if (found.every((other) => far(other, colour) > APART)) found.push(colour)
    if (found.length === count) break
  }
  return found.map(css)
}
