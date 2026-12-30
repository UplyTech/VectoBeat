import { NextResponse } from "next/server"
import { CommunityError } from "@/lib/community/core"
import { logError } from "@/lib/utils/error-handling"

/** An answer the team area understands: `code` picks the sentence in components/team/parts.tsx. */
export class TeamError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    /** What is left to do, e.g. the names of missing environment variables. Never a value. */
    readonly details?: Record<string, unknown>,
  ) {
    super(code)
    this.name = "TeamError"
  }
}

/** Runs the work of a route and turns what goes wrong into a short answer without internals. */
export const teamAnswer = async (work: () => Promise<unknown>) => {
  try {
    const result = await work()
    if (result instanceof Response) return result
    return NextResponse.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    if (error instanceof TeamError) return NextResponse.json({ error: error.code, ...error.details }, { status: error.status, headers: { "Cache-Control": "no-store" } })
    // Shared code of the public pages refuses in its own way.
    if (error instanceof CommunityError) return NextResponse.json({ error: error.code }, { status: error.status, headers: { "Cache-Control": "no-store" } })
    logError("[VectoBeat] Team area request failed:", error)
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
}

/** The JSON object of a request; anything else counts as empty. */
export const readBody = async (request: Request): Promise<Record<string, unknown>> => {
  const body: unknown = await request.json().catch(() => null)
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {}
}

export const cleanText = (value: unknown, longest: number) => (typeof value === "string" ? value.replaceAll("\u0000", "").trim().slice(0, longest) : "")
