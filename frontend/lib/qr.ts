import { correction, generate } from "lean-qr"
import { toSvgDataURL } from "lean-qr/extras/svg"

/** QR code for a link, calculated here and handed out as a picture. No other service sees the link. */
export const linkQr = (link: string): string | null => {
  try {
    return toSvgDataURL(generate(link, { minCorrectionLevel: correction.M }), { on: "#120a1c", off: "white", pad: 3 })
  } catch {
    return null
  }
}
