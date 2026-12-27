import { NextResponse, type NextRequest } from "next/server"
import { getPrismaClient } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

export async function GET(req: NextRequest) {
    const guard = await requireTeam(req, "servers", "see")
    if (!guard.ok) return guard.response

    try {
        const prisma = getPrismaClient()
        if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

        const instances = await prisma.botInstance.findMany({
            orderBy: { lastHeartbeat: "desc" },
        })

        return NextResponse.json(instances)
    } catch (error) {
        console.error("Get Federation Instances Error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}

export async function DELETE(req: NextRequest) {
    const guard = await requireTeam(req, "servers", "change")
    if (!guard.ok) return guard.response

    try {
        const id = req.nextUrl.searchParams.get("id")
        if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 })

        const prisma = getPrismaClient()
        if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

        await auditTeam(guard, "servers", "remove_bot_process", id)
        await prisma.botInstance.delete({
            where: { id }
        })

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error("Delete Federation Instance Error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
