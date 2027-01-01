/** An empty page and the ways to write on it. */
import { PDFDocument, StandardFonts, rgb, type Color } from "pdf-lib"
import { readFile } from "fs/promises"
import { join } from "path"
import { wordsFor } from "./words"

export const MARGIN_X = 48

/** An empty page with fonts, colours and the ways to write on it. */
export const openSheet = async () => {
  const doc = await PDFDocument.create()
  const page = doc.addPage([595, 842])
  const baseFont = await doc.embedFont(StandardFonts.Helvetica)
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold)
  const pageWidth = page.getWidth()
  const pageHeight = page.getHeight()

  let logoImage: Awaited<ReturnType<typeof doc.embedPng>> | null = null
  try {
    const logoBuffer = await readFile(join(process.cwd(), "public", "logo.png"))
    logoImage = await doc.embedPng(logoBuffer)
  } catch (error) {
    console.warn("[VectoBeat] Could not embed invoice logo:", error)
  }

  const palette: Record<string, Color> = {
    background: rgb(0.97, 0.97, 0.99),
    header: rgb(0.06, 0.08, 0.13),
    accent: rgb(0.95, 0.52, 0.2),
    secondaryAccent: rgb(0.42, 0.5, 0.96),
    text: rgb(0.13, 0.15, 0.2),
    muted: rgb(0.45, 0.47, 0.53),
    border: rgb(0.82, 0.85, 0.9),
    rowAlt: rgb(0.99, 0.99, 1),
  }

  const getFont = (variant: "regular" | "bold") => (variant === "bold" ? boldFont : baseFont)

  const drawText = (
    text: string,
    x: number,
    y: number,
    opts: { size?: number; color?: Color; font?: "regular" | "bold" } = {},
  ) => {
    const { size = 11, color = palette.text, font = "regular" } = opts
    page.drawText(text, {
      x,
      y,
      size,
      font: getFont(font),
      color,
    })
  }

  const wrapText = (text: string, maxWidth: number, size: number, font: "regular" | "bold" = "regular") => {
    const activeFont = getFont(font)
    const lines: string[] = []
    const paragraphs = String(text || "").split(/\r?\n/)

    paragraphs.forEach((paragraph, index) => {
      const words = paragraph.trim().length ? paragraph.trim().split(/\s+/) : []
      let current = ""
      if (words.length === 0) {
        lines.push("")
      }
      words.forEach((word) => {
        const tentative = current ? `${current} ${word}` : word
        const width = activeFont.widthOfTextAtSize(tentative, size)
        if (width > maxWidth && current) {
          lines.push(current)
          current = word
        } else {
          current = tentative
        }
      })
      if (current) {
        lines.push(current)
      }
      if (index < paragraphs.length - 1) {
        lines.push("")
      }
    })

    return lines.length ? lines : [""]
  }

  const drawWrappedText = (
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    size: number,
    font: "regular" | "bold" = "regular",
    lineHeight = 14,
  ) => {
    const lines = wrapText(text, maxWidth, size, font)
    lines.forEach((line, index) => {
      drawText(line, x, y - index * lineHeight, { size, font })
    })
    return lines.length * lineHeight
  }

  return { doc, page, pageWidth, pageHeight, boldFont, logoImage, palette, getFont, drawText, wrapText, drawWrappedText }
}

export type Sheet = Awaited<ReturnType<typeof openSheet>> & ReturnType<typeof wordsFor>
