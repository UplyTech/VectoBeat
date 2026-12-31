import { NextResponse } from "next/server"
import { resolveRateLimitIp } from "@/lib/client-ip"
import { fetchCover } from "@/lib/cover-proxy"

/** A long playlist has many covers. They stay in the browser for a day, so this is only reached by abuse. */
const PER_MINUTE = 600
const seen = new Map<string, number>()
let minute = 0

const tooMany = (ip: string) => {
  const now = Math.floor(Date.now() / 60_000)
  if (now !== minute) {
    minute = now
    seen.clear()
  }
  const count = (seen.get(ip) ?? 0) + 1
  seen.set(ip, count)
  return count > PER_MINUTE
}

const refuse = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } })

/** Not below /api, because the limit for the interface is far lower. */
export const createCoverHandler = (load: typeof fetchCover = fetchCover) => async (request: Request) => {
  // Pictures for our own pages only, not for others.
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin") return refuse(403)
  if (tooMany(resolveRateLimitIp(request.headers))) return refuse(429)
  const picture = await load(new URL(request.url).searchParams.get("u"))
  if (!picture) return refuse(404)
  return new NextResponse(Buffer.from(picture.body), {
    headers: {
      "Content-Type": picture.contentType,
      "Content-Length": String(picture.body.byteLength),
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  })
}

export const GET = createCoverHandler()
