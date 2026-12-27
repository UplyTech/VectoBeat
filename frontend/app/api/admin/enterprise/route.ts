import { NextResponse, type NextRequest } from "next/server"
import { getPrismaClient } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

export async function GET(req: NextRequest) {
    const guard = await requireTeam(req, "enterprise", "see")
    if (!guard.ok) return guard.response

    try {
        const prisma = getPrismaClient()
        if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

        const settings = await prisma.enterpriseSetting.findMany({
            orderBy: { createdAt: "desc" },
            take: 200,
        })

        return NextResponse.json(settings)
    } catch (error) {
        console.error("Get Enterprise Settings Error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}

export async function POST(req: NextRequest) {
    const guard = await requireTeam(req, "enterprise", "change")
    if (!guard.ok) return guard.response

    try {
        const body = await req.json()
        const { guildId, domain, ssoEnabled, ssoProvider, ssoConfig, branding } = body

        if (!guildId) return NextResponse.json({ error: "guildId is required" }, { status: 400 })

        const prisma = getPrismaClient()
        if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

        await auditTeam(guard, "enterprise", "save_enterprise", String(guildId))
        const setting = await prisma.enterpriseSetting.upsert({
            where: { guildId },
            update: {
                domain,
                ssoEnabled: ssoEnabled ?? false,
                ssoProvider,
                ssoConfig: ssoConfig ?? undefined,
                branding: branding ?? undefined,
            },
            create: {
                guildId,
                domain,
                ssoEnabled: ssoEnabled ?? false,
                ssoProvider,
                ssoConfig: ssoConfig ?? undefined,
                branding: branding ?? undefined,
            }
        })

        return NextResponse.json(setting)
    } catch (error) {
        console.error("Upsert Enterprise Settings Error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}

export async function DELETE(req: NextRequest) {
    const guard = await requireTeam(req, "enterprise", "change")
    if (!guard.ok) return guard.response

    try {
        const id = req.nextUrl.searchParams.get("id")
        if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 })

        const prisma = getPrismaClient()
        if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

        await auditTeam(guard, "enterprise", "delete_enterprise", id)
        await prisma.enterpriseSetting.delete({
            where: { id }
        })

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error("Delete Enterprise Settings Error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
