/** The page with privacy information. */
import { pick } from "../i18n/translate"
import { PRIVACY_EMAIL } from "../legal/company"
import { MARGIN, COLOR_TEXT } from "./layout"
import { sanitizePdfText } from "./text"
import type { PdfGenerator } from "../pdf-generator"

// Helper to add legal text page
export const drawLegalPage = (pdf: PdfGenerator) => {
  pdf.addPage()
  pdf.drawSectionTitle(pick({ en: "Legal information and privacy", de: "Rechtliches und Datenschutz" }, pdf.language))

  const lines = pick(
    {
      en: [
        "This document contains a copy of your personal data stored by VectoBeat, operated by UplyTech.",
        "",
        "Data controller:",
        "UplyTech",
        PRIVACY_EMAIL,
        "",
        "Purpose of processing:",
        "We process your data to provide VectoBeat, including music playback, bot management",
        "and community features. You receive this copy under Article 15 GDPR (right of access).",
        "",
        "How long we keep it:",
        "We keep your data only as long as we need it for our services or the law requires it.",
        "You have the right to have this data corrected or deleted.",
        "",
        "Security:",
        "This document contains sensitive personal data. Please keep it in a safe place.",
      ],
      de: [
        "Dieses Dokument enthält eine Kopie deiner persönlichen Daten bei VectoBeat, betrieben von UplyTech.",
        "",
        "Verantwortlicher:",
        "UplyTech",
        PRIVACY_EMAIL,
        "",
        "Zweck der Verarbeitung:",
        "Wir verarbeiten deine Daten, um VectoBeat anzubieten, also Musikwiedergabe, Verwaltung des Bots",
        "und Community-Funktionen. Du bekommst diese Kopie nach Artikel 15 DSGVO (Auskunftsrecht).",
        "",
        "Speicherdauer:",
        "Wir speichern deine Daten nur so lange, wie wir sie für unsere Dienste brauchen oder das Gesetz",
        "es verlangt. Du hast das Recht, diese Daten berichtigen oder löschen zu lassen.",
        "",
        "Sicherheit:",
        "Dieses Dokument enthält sensible persönliche Daten. Bitte bewahre es sicher auf.",
      ],
    },
    pdf.language,
  )

  let y = pdf.cursorY
  for (const line of lines) {
    pdf.page.drawText(sanitizePdfText(line), {
      x: MARGIN,
      y: y,
      size: 10,
      font: line.endsWith(":") ? pdf.boldFont : pdf.font,
      color: COLOR_TEXT,
    })
    y -= 15
  }
  pdf.cursorY = y
}
