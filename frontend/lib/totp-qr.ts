import { correction, generate } from "lean-qr"
import { toSvgDataURL } from "lean-qr/extras/svg"

/**
 * QR code for an otpauth:// URI, built locally as an SVG data URL. The URI
 * carries the TOTP secret, so it must not go to a third-party QR service.
 */
export const totpQrDataUrl = (otpauth: string | null | undefined): string | null => {
  if (!otpauth || !otpauth.startsWith("otpauth://")) return null
  try {
    const code = generate(otpauth, { minCorrectionLevel: correction.M })
    return toSvgDataURL(code, { on: "black", off: "white", pad: 4 })
  } catch {
    return null
  }
}
