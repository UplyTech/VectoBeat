/** Lightest area of the panel that carries text in the accent colour. */
const SURFACE = "#1d1824"
const READABLE = 4.5
const DARK = "#120a02"
const LIGHT = "#ffffff"

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
const toHex = (values: number[]) => `#${values.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`
const mix = (hex: string, other: string, share: number) => {
  const second = channels(other)
  return toHex(channels(hex).map((value, i) => value + (second[i] - value) * share))
}
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((value) => {
    const part = value / 255
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Contrast of two colours by WCAG, 1 to 21. */
export const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (light + 0.05) / (dark + 0.05)
}

/** The colour a server has chosen, lightened as far as text needs it, and the ink that goes on top. */
export const readableAccent = (colour: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(colour)) return null
  let accent = colour.toLowerCase()
  // Active items sit on a light tint of the accent itself.
  const reads = () => [SURFACE, mix("#0b0a0d", accent, 0.15)].every((ground) => contrast(accent, ground) >= READABLE)
  for (let share = 0.05; !reads() && share <= 1; share += 0.05) accent = mix(colour.toLowerCase(), LIGHT, share)
  return { accent, ink: contrast(accent, DARK) >= contrast(accent, LIGHT) ? DARK : LIGHT }
}
