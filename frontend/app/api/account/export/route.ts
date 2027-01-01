import { NextResponse, type NextRequest } from "next/server"
import { PDFDocument } from "pdf-lib"
import path from "path"
import { getFullUserData, getStoredUserProfile, getPool } from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { requestLanguage } from "@/lib/email-language"
import { pick, type Words } from "@/lib/i18n/translate"
import { PdfGenerator, formatPdfDate } from "@/lib/pdf-generator"
import { logError } from "@/lib/utils/error-handling"
import { buildJsonExport } from "@/lib/account-export-json"
import { exportRecords } from "@/lib/account-records"
import { readMusicStats, readPersonalAuto } from "@/lib/personal-stats"
import { exportConnections } from "@/lib/connections/own-data"
import { community, orEmpty } from "@/lib/community/core"
import { exportCommunity } from "@/lib/community/own-data"
import type { Book } from "./_parts/book"
import { drawPerson } from "./_parts/person"
import { drawSafety } from "./_parts/safety"
import { drawUse } from "./_parts/use"
import { drawTraces } from "./_parts/traces"

// Every export is logged (privacy policy: entry deleted after 30 days, lib/retention.ts).
const logExportRequest = async (discordId: string) => {
  const db = getPool()
  if (!db) return
  try {
    await db.dataExportRequest.create({ data: { discordId, status: "completed" } })
  } catch (err) {
    logError("Failed to log compliance data export request", err)
  }
}

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const auth = await verifyRequestForUser(request, discordId)
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const [userData, storedProfile, music, communityData, connections, voice] = await Promise.all([
    getFullUserData(discordId),
    getStoredUserProfile(discordId),
    readMusicStats(discordId),
    orEmpty((async () => exportCommunity(discordId, community()))(), null),
    orEmpty((async () => exportConnections(discordId, community()))(), null),
    readPersonalAuto(discordId),
  ])

  if (!userData) {
    return NextResponse.json({ error: "Failed to fetch user data" }, { status: 500 })
  }

  const records = await orEmpty((async () => exportRecords(discordId, [userData.contact?.email, storedProfile?.email], community()))(), null)

  // Machine-readable copy for data portability (Art. 20 GDPR, review M3).
  if (request.nextUrl.searchParams.get("format") === "json") {
    await logExportRequest(discordId)
    const body = JSON.stringify({ ...buildJsonExport(discordId, userData as Record<string, unknown>, storedProfile), musicStatistics: music ?? "The bot could not be reached. Please export again later.", community: communityData ?? "The database could not be reached. Please export again later.", otherRecords: records ?? "The database could not be reached. Please export again later.", connections: connections ?? "The database could not be reached. Please export again later.", voiceChannel: voice ? { greeting: voice.greeting, reactToGames: voice.games } : "The bot could not be reached. Please export again later." }, null, 2)
    return new NextResponse(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="vectobeat-data-${discordId}.json"`,
        "Cache-Control": "no-store",
      },
    })
  }

  // --- Generate PDF ---
  const language = requestLanguage(request)
  const say = (en: string, de: string) => pick({ en, de } satisfies Words, language)
  const formatDate = (date: Date | string | null | undefined) => formatPdfDate(date, language)
  const yesNo = (value: unknown) => (value ? say("Yes", "Ja") : say("No", "Nein"))
  const onOff = (value: unknown) => (value ? say("On", "An") : say("Off", "Aus"))

  const doc = await PDFDocument.create()

  // Attempt to resolve logo path
  const logoPath = path.join(process.cwd(), "public", "logo.png")

  const gen = new PdfGenerator(doc, logoPath, language)
  await gen.init()

  const book: Book = { gen, say, yesNo, onOff, formatDate, userData, storedProfile, music, voice, communityData, connections, records }
  drawPerson(book)
  drawSafety(book)
  drawUse(book)
  drawTraces(book)
  gen.addLegalPage()

  const pdfBytes = await doc.save()

  await logExportRequest(discordId)

  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="vectobeat-data-${discordId}.pdf"`,
    },
  })
}
