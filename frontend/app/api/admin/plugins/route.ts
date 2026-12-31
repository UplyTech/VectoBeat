import { NextResponse, type NextRequest } from "next/server"
import { getPrismaClient } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

export async function GET(req: NextRequest) {
  const guard = await requireTeam(req, "plugins", "see")
  if (!guard.ok) return guard.response

  try {
    const prisma = getPrismaClient()
    if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

    const plugins = await prisma.plugin.findMany({
      include: { sources: true },
      orderBy: { createdAt: 'desc' }
    })
    
    return NextResponse.json(plugins)
  } catch (error) {
    console.error("Get Plugins Error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireTeam(req, "plugins", "change")
  if (!guard.ok) return guard.response

  try {
    const body = await req.json()
    const { name, description, version, author, price, verified, enabled, configSchema, sources } = body
    
    const prisma = getPrismaClient()
    if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

    await auditTeam(guard, "plugins", "add_plugin", String(name ?? ""))
    const plugin = await prisma.plugin.create({
      data: {
        name,
        description,
        version,
        author,
        price,
        verified: verified ?? false,
        enabled: enabled ?? true,
        configSchema: configSchema ?? undefined,
        sources: {
          create: sources?.map((s: any) => ({
            language: s.language,
            filename: s.filename,
            content: s.content,
            entryPoint: s.entryPoint ?? false
          }))
        }
      }
    })
    
    return NextResponse.json(plugin)
  } catch (error) {
    console.error("Create Plugin Error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  const guard = await requireTeam(req, "plugins", "change")
  if (!guard.ok) return guard.response

  try {
    const body = await req.json()
    const { id, name, description, version, author, price, verified, enabled, configSchema, sources } = body
    
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 })

    const prisma = getPrismaClient()
    if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

    await auditTeam(guard, "plugins", "change_plugin", String(id))
    // First delete existing sources if sources are provided in update
    if (sources) {
      await prisma.pluginSource.deleteMany({
        where: { pluginId: id }
      })
    }

    const plugin = await prisma.plugin.update({
      where: { id },
      data: {
        name,
        description,
        version,
        author,
        price,
        verified,
        enabled,
        configSchema: configSchema ?? undefined,
        sources: sources ? {
          create: sources.map((s: any) => ({
            language: s.language,
            filename: s.filename,
            content: s.content,
            entryPoint: s.entryPoint ?? false
          }))
        } : undefined
      }
    })
    
    return NextResponse.json(plugin)
  } catch (error) {
    console.error("Update Plugin Error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireTeam(req, "plugins", "change")
  if (!guard.ok) return guard.response

  try {
    const id = req.nextUrl.searchParams.get("id")
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 })

    const prisma = getPrismaClient()
    if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

    await auditTeam(guard, "plugins", "delete_plugin", id)
    await prisma.plugin.delete({
      where: { id }
    })
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Delete Plugin Error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
