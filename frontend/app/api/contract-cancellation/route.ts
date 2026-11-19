import { type NextRequest, NextResponse } from "next/server"
import { resolveRateLimitIp } from "@/lib/client-ip"
import {
  allowCancellationAttempt,
  cancellationReference,
  cancellationSummary,
  parseCancellation,
  submitCancellation,
} from "@/lib/contract-cancellation"
import { logError } from "@/lib/utils/error-handling"

/**
 * § 312k BGB: the cancellation button must work without sign-in, so this
 * route is public on purpose. It only writes the declaration of the caller
 * and mails it to the address they entered; it reads no account data.
 * Abuse guard: at most 5 declarations per client address in 10 minutes.
 */
const allow = allowCancellationAttempt

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 })
  }
  if (!allow(resolveRateLimitIp(request.headers), Date.now())) {
    return NextResponse.json({ error: "rate" }, { status: 429 })
  }
  const parsed = parseCancellation(body ?? {})
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }
  try {
    const record = await submitCancellation(parsed.data)
    return NextResponse.json({
      id: record.id,
      receivedAt: record.receivedAt.toISOString(),
      confirmationSent: record.confirmationSent,
      channel: record.channel ?? "page_failed",
      reference: cancellationReference(record.id),
      summary: cancellationSummary(record),
    })
  } catch (error) {
    logError("[VectoBeat] Cancellation could not be stored:", error)
    return NextResponse.json({ error: "generic" }, { status: 500 })
  }
}
