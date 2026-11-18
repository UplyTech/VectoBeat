import { NextResponse, type NextRequest } from "next/server"
import { getPrismaClient } from "@/lib/db"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { claimedDiscordId } from "@/lib/route-guards"

// The catalogue is public; which plugins a guild has installed is not.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const guildId = searchParams.get("guildId")
  if (guildId) {
    const access = await verifyControlPanelGuildAccess(req, claimedDiscordId(req), guildId)
    if (!access.ok) {
      return NextResponse.json({ error: access.code }, { status: access.status === 400 ? 401 : access.status })
    }
  }

  const prisma = getPrismaClient()
  if (!prisma) {
    return NextResponse.json({ error: "Database not configured" }, { status: 500 })
  }

  try {
    const plugins = await prisma.plugin.findMany({
      where: {
        enabled: true
      },
      orderBy: {
        downloads: 'desc'
      },
      select: {
        id: true,
        name: true,
        description: true,
        version: true,
        author: true,
        price: true,
        downloads: true,
        rating: true,
        verified: true,
        createdAt: true,
        updatedAt: true
      }
    })

    if (guildId) {
        const installations = await prisma.pluginInstallation.findMany({
            where: { guildId }
        })
        const installedIds = new Set(installations.map((i: { pluginId: string }) => i.pluginId))
        
        const pluginsWithStatus = plugins.map((p: any) => ({
            ...p,
            installed: installedIds.has(p.id)
        }))
        return NextResponse.json(pluginsWithStatus)
    }
    
    return NextResponse.json(plugins)
  } catch (error) {
    console.error("Plugins Fetch Error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
