import { type NextRequest, NextResponse } from "next/server"
import { confirmCancellation } from "@/lib/cancellation-confirm"
import { isJsonRequest, isSameOriginRequest } from "@/lib/same-origin"
import { logError } from "@/lib/utils/error-handling"

/**
 * Button "Kündigung zum Laufzeitende bestätigen" (owner decision 19.11.2026).
 * Public on purpose: the one-time token from the mail is the proof. POST
 * only, same-origin JSON with the token in the body (CSRF), so a mail scanner
 * that fetches the link changes nothing. Not behind PAYMENTS_ENABLED: a
 * cancellation is never blocked.
 *
 * 200 done (the same whether a subscription matched or not), 403 wrong
 * origin or unknown token, 410 used or expired token, 415 no JSON.
 */
export const createConfirmHandler = (confirm: typeof confirmCancellation = confirmCancellation) =>
  async (request: NextRequest) => {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ error: "cross_origin_forbidden" }, { status: 403 })
    }
    if (!isJsonRequest(request)) {
      return NextResponse.json({ error: "json_required" }, { status: 415 })
    }
    let body: Record<string, unknown>
    try {
      body = (await request.json()) as Record<string, unknown>
    } catch {
      return NextResponse.json({ error: "invalid_body" }, { status: 400 })
    }
    try {
      const result = await confirm(body?.token)
      if (result.status === "invalid") return NextResponse.json({ error: "invalid" }, { status: 403 })
      if (result.status === "gone") return NextResponse.json({ error: "gone" }, { status: 410 })
      return NextResponse.json({ status: "done", mail: result.mail })
    } catch (error) {
      logError("[VectoBeat] Cancellation confirmation failed:", error)
      return NextResponse.json({ error: "generic" }, { status: 503 })
    }
  }

export const POST = createConfirmHandler()
