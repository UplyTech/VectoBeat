import { type NextRequest, NextResponse } from "next/server"
import { readNewsletterToken } from "@/lib/newsletter-request"
import { confirmPlanNotice } from "@/lib/plan-notice"

// Needs the button on /plan-notice, so programs that open every link in a mail confirm nothing.
export async function POST(request: NextRequest) {
  const done = await confirmPlanNotice((await readNewsletterToken(request)).token).catch(() => false)
  return NextResponse.redirect(new URL(`/plan-notice?status=${done ? "confirmed" : "invalid"}`, process.env.NEXT_PUBLIC_URL || request.nextUrl.origin), 303)
}
