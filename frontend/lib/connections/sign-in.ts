import { randomBytes, timingSafeEqual } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"

/** The way to another service and back. A cookie proves that whoever comes back is the one who left. */
const COOKIE = "vb_connect"
const TEN_MINUTES = 600

const base = () => (process.env.NEXT_PUBLIC_URL || "http://localhost:3050").replace(/\/+$/, "")
export const callbackUrl = (path: string) => `${base()}${path}`

export const leave = (target: (_state: string) => string, note: Record<string, string>) => {
  const state = randomBytes(24).toString("base64url")
  const response = NextResponse.redirect(target(state), 303)
  response.cookies.set(COOKIE, JSON.stringify({ ...note, state }), { httpOnly: true, sameSite: "lax", secure: base().startsWith("https:"), path: "/", maxAge: TEN_MINUTES })
  return response
}

/** What was noted on the way out, or null if somebody else comes back. */
export const comeBack = (request: NextRequest): Record<string, string> | null => {
  try {
    const note = JSON.parse(request.cookies.get(COOKIE)?.value ?? "") as Record<string, string>
    const [ours, theirs] = [Buffer.from(String(note.state)), Buffer.from(request.nextUrl.searchParams.get("state") ?? "")]
    return ours.length === theirs.length && timingSafeEqual(ours, theirs) ? note : null
  } catch {
    return null
  }
}

/** Somebody comes back who never left, or only after the ten minutes. Nothing is read or stored for them. */
export const refuse = () => NextResponse.json({ error: "Please start again from the page you came from." }, { status: 400 })

/** Back to our page, which says how it went. */
export const arrive = (path: string, outcome: string) => {
  const url = new URL(callbackUrl(path))
  url.searchParams.set("connected", outcome)
  const response = NextResponse.redirect(url, 303)
  response.cookies.delete({ name: COOKIE, path: "/" })
  return response
}
