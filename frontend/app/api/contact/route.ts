import { type NextRequest, NextResponse } from "next/server"
import { resolveRateLimitIp } from "@/lib/client-ip"
import { clean, mayWriteFrom } from "@/lib/community/core"
import { createContactMessage } from "@/lib/db"
import { rateLimitBucket } from "@/lib/ip-truncate"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
type Deps = { allow?: typeof mayWriteFrom; save?: typeof createContactMessage }

/** The forms without sign-in. Whoever sees "It is with us" can rely on it, so nothing fails silently here. */
export const createContactHandler = ({ allow = mayWriteFrom, save = createContactMessage }: Deps = {}) => async (request: NextRequest) => {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const input = {
    name: clean(body?.name, 120),
    email: clean(body?.email, 190),
    company: clean(body?.company, 120) || null,
    topic: clean(body?.topic, 80),
    subject: clean(body?.subject, 190) || null,
    message: clean(body?.message, 10_000),
  }
  if (!input.name || !EMAIL.test(input.email) || !input.topic || !input.message) return NextResponse.json({ error: "Name, email, topic and message are required" }, { status: 400 })
  if (!(await allow(rateLimitBucket(resolveRateLimitIp(request.headers)) ?? "unknown"))) return NextResponse.json({ error: "too_many_requests" }, { status: 429 })
  // How urgent it is, the team decides.
  const saved = await save({ ...input, priority: "normal", source: "form" })
  return saved ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Unable to send message right now" }, { status: 503 })
}

export const POST = createContactHandler()
