import { type NextRequest, NextResponse } from "next/server"
import { resolveRateLimitIp } from "@/lib/client-ip"
import { allowClient } from "@/lib/cancellation-rate-limit"
import { cancellationResponse, parseCancellation, submitCancellation } from "@/lib/contract-cancellation"
import { isJsonRequest, isSameOriginRequest } from "@/lib/same-origin"
import { logError } from "@/lib/utils/error-handling"

/**
 * § 312k BGB: the cancellation button must work without sign-in, so this
 * route is public on purpose. It only writes the declaration of the caller
 * and mails it to the address they entered; it reads no account data.
 * Abuse guards in lib/cancellation-rate-limit.ts: 5 declarations per client
 * (IPv6 per /64) in 10 minutes, mails capped per recipient and globally.
 * The limits never block the button (security review F2): above a limit the
 * declaration is still stored and confirmed on the page, only no mail goes out.
 */

export async function POST(request: NextRequest) {
  // Security review F8: only same-origin JSON, as for account/delete. The
  // form on /vertraege-kuendigen always sends that; JSON forces a CORS
  // preflight for other sites.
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
  const parsed = parseCancellation(body ?? {})
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }
  try {
    // The mail part runs after the answer; the answer never says whether
    // the address belongs to an account (no enumeration).
    const clientAllowed = await allowClient(resolveRateLimitIp(request.headers))
    const { record, delivery } = await submitCancellation(parsed.data, { clientAllowed })
    void delivery
    return NextResponse.json(cancellationResponse(record))
  } catch (error) {
    logError("[VectoBeat] Cancellation could not be stored:", error)
    return NextResponse.json({ error: "generic" }, { status: 500 })
  }
}
