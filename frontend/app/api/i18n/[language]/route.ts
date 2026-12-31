import { type NextRequest, NextResponse } from "next/server"
import { isStandard, isUiLanguage } from "@/lib/i18n/languages"
import { languagePack } from "@/lib/translations"

/**
 * All texts of one language as a script, loaded by the root layout ahead of the page. English and
 * German are part of the pages. The address holds the mark of the texts, so a browser may keep them.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ language: string }> }) {
  const { language } = await params
  if (!isUiLanguage(language) || isStandard(language)) return NextResponse.json({ error: "not_found" }, { status: 404 })
  const { texts, key } = await languagePack(language)
  const kept = request.nextUrl.searchParams.get("v") === key
  return new Response(`(self.vectobeatTexts??={})[${JSON.stringify(language)}]=${JSON.stringify({ key, texts })}`, {
    headers: { "Content-Type": "text/javascript; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": kept ? "public, max-age=31536000, immutable" : "no-store" },
  })
}
