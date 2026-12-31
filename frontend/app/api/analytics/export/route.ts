import { NextResponse, type NextRequest } from "next/server"
import path from "node:path"
import { promises as fs } from "node:fs"
import { type VerifyDeps, verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
const EXPORT_ROOT =
  process.env.ANALYTICS_EXPORT_PATH || path.resolve(process.cwd(), "..", "bot", "data", "analytics_exports")

type ExportDeps = VerifyDeps & { readFile?: typeof fs.readFile }

export const createAnalyticsExportHandlers = (deps: ExportDeps = {}) => {
  const readFile = deps.readFile ?? fs.readFile

  const getHandler = async (request: NextRequest) => {
    const discordId = request.nextUrl.searchParams.get("discordId")
    const guildId = request.nextUrl.searchParams.get("guildId")
    if (!discordId || !guildId) {
      return NextResponse.json({ error: "discordId_and_guildId_required" }, { status: 400 })
    }

    const access = await verifyControlPanelGuildAccess(request, discordId, guildId, deps)
    if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
    const plan = getPlanCapabilities(access.tier)
    const hasPredictive = plan.serverSettings.maxAnalyticsMode === "predictive"
    if (!plan.serverSettings.exportWebhooks || !hasPredictive) {
      return NextResponse.json({ error: "growth_required" }, { status: 403 })
    }

    const safeFile = path.basename(guildId).replace(/[^a-zA-Z0-9_-]/g, "")
    const resolved = path.resolve(EXPORT_ROOT, `${safeFile}.jsonl`)
    if (!resolved.startsWith(path.resolve(EXPORT_ROOT))) {
      return NextResponse.json({ error: "invalid_path" }, { status: 400 })
    }

    try {
      const contents = await readFile(resolved)
      const response = new NextResponse(contents, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeFile}-analytics.jsonl"`,
          "Cache-Control": "no-store",
        },
      })
      return response
    } catch (error: any) {
      if (error && error.code === "ENOENT") {
        // Gracefully return an empty payload when no export exists yet instead of 404.
        return new NextResponse("", {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": `attachment; filename="${safeFile}-analytics.jsonl"`,
            "Cache-Control": "no-store",
          },
        })
      }
      console.error("[VectoBeat] Failed to load analytics export:", error)
      return NextResponse.json({ error: "export_unavailable" }, { status: 500 })
    }
  }

  return { GET: getHandler }
}

const defaultHandlers = createAnalyticsExportHandlers()
export const GET = defaultHandlers.GET
