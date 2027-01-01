/** Cookies of the sign-in. */
import { NextResponse } from "next/server"
import { SESSION_DAYS } from "@/lib/session"
import { VERIFIER_COOKIE } from "@/lib/login-state"

export const clearPkceCookie = (response: NextResponse) => {
  response.cookies.set(VERIFIER_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  })
}

export const setLoginCookies = (response: NextResponse, token: string, userId: string) => {
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: SESSION_DAYS * 86_400 } as const
  response.cookies.set("discord_token", token, options)
  response.cookies.set("discord_user_id", userId, options)
  // Backwards-compatible cookie names used by some API routes.
  response.cookies.set("discord_id", userId, options)
  response.cookies.set("discordId", userId, options)
}
