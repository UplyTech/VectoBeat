import { type NextRequest, NextResponse } from "next/server"
import { listPublishedReviews, parseReview, saveReview } from "@/lib/reviews"

export async function GET() {
  return NextResponse.json({ reviews: await listPublishedReviews() })
}

export async function POST(request: NextRequest) {
  const input = parseReview(await request.json().catch(() => null))
  if (!input) return NextResponse.json({ error: "invalid_review" }, { status: 400 })
  if (!(await saveReview(input))) return NextResponse.json({ error: "not_saved" }, { status: 503 })
  return NextResponse.json({ success: true }, { status: 201 })
}
