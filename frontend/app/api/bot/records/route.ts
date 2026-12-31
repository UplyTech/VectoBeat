import type { NextRequest } from "next/server"
import { answerBot, listRecords, readRecords, writeRecords } from "@/lib/bot-records"

/** The second copy of playlists and server settings, for the bot only (bot/src/services/storage.py). */
export const GET = (request: NextRequest) => answerBot(request, () => listRecords(request.nextUrl.searchParams.get("after")))

export const POST = (request: NextRequest) =>
  answerBot(request, async () => {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    return body && "read" in body ? readRecords(body.read) : writeRecords(body?.write)
  })
