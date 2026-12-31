import { NextResponse } from "next/server"
import { receiveWebhook } from "@/lib/uplytech/webhook"

/** UplyTech says that something about plans has changed. The signature is checked in lib/uplytech/webhook.ts. */
export async function POST(request: Request) {
  const { status, body } = await receiveWebhook(request)
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}
