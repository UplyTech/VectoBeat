import { NextRequest, NextResponse } from "next/server"
import fs from "fs/promises"
import path from "path"
import dotenv from "dotenv"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

/** Set by the computer, not by us. */
const NOT_OURS = new Set(["PATH", "HOME", "PWD", "OLDPWD", "SHLVL", "HOSTNAME", "USER", "LOGNAME", "SHELL", "TERM", "LANG", "TZ", "INIT_CWD", "NODE_VERSION", "YARN_VERSION"])

const getEnvPath = (target: "frontend" | "bot") =>
  target === "bot" ? path.resolve(process.cwd(), "../bot/.env") : path.resolve(process.cwd(), ".env")

const readEnvFile = async (target: "frontend" | "bot") => {
  const envPath = getEnvPath(target)
  try {
    const raw = await fs.readFile(envPath, "utf8")
    return dotenv.parse(raw)
  } catch {
    return {}
  }
}

const writeEnvFile = async (target: "frontend" | "bot", entries: Record<string, string>) => {
  const envPath = getEnvPath(target)
  const lines = Object.keys(entries)
    .sort()
    .map((key) => `${key}=${entries[key] ?? ""}`)
  await fs.writeFile(envPath, lines.join("\n"), "utf8")
}

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  const targetParam = request.nextUrl.searchParams.get("target")
  const target = targetParam === "bot" ? "bot" : "frontend"
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "keys", "see", discordId)
  if (!guard.ok) return guard.response

  const fileEnv = await readEnvFile(target)
  const merged: Record<string, string> = { ...fileEnv }
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === "string") {
      merged[key] = value
    }
  }

  // Whether a value is there, never the value itself: passwords do not belong in a browser.
  const entries = Object.entries(merged)
    .filter(([key]) => /^[A-Z][A-Z0-9_]{1,80}$/.test(key) && !NOT_OURS.has(key))
    .map(([key, value]) => ({ key, set: Boolean(value) }))
    .sort((a, b) => (a.key < b.key ? -1 : 1))
  return NextResponse.json({ entries, source: { file: getEnvPath(target), target } })
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const discordId = typeof body?.discordId === "string" ? body.discordId : null
    const target = body?.target === "bot" ? "bot" : "frontend"
    const updates = Array.isArray(body?.updates) ? (body.updates as Array<{ key?: string; value?: string }>) : []

    if (!discordId) {
      return NextResponse.json({ error: "discordId is required" }, { status: 400 })
    }
    const guard = await requireTeam(request, "keys", "change", discordId)
    if (!guard.ok) return guard.response
    if (!updates.length) {
      return NextResponse.json({ error: "no_updates" }, { status: 400 })
    }
    // A line break in a value would add further variables to the file.
    if (!updates.every(({ key, value }) => /^[A-Z][A-Z0-9_]{1,80}$/.test(key ?? "") && !/[\r\n\0]/.test(String(value ?? "")))) {
      return NextResponse.json({ error: "invalid_entry" }, { status: 400 })
    }
    await auditTeam(guard, "keys", "change_env", updates.map(({ key }) => key).join(", "), { target })

    const current = await readEnvFile(target)
    const next = { ...current }
    for (const entry of updates) {
      if (!entry.key) continue
      next[entry.key] = entry.value ?? ""
    }
    await writeEnvFile(target, next)

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[VectoBeat] Failed to update env:", error)
    return NextResponse.json({ error: "unable_to_update_env" }, { status: 500 })
  }
}
