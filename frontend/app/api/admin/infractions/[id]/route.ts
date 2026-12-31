import { NextRequest, NextResponse } from "next/server"
import { getPrismaClient } from "@/lib/prisma"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

export async function DELETE(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { id } = await context.params
    try {
        const { discordId } = await request.json()

        if (!discordId) {
            return NextResponse.json({ error: "discordId is required" }, { status: 400 })
        }

        const guard = await requireTeam(request, "appeals", "change", discordId)
        if (!guard.ok) return guard.response
        await auditTeam(guard, "appeals", "lift_ban", id)

        const prisma = getPrismaClient()
        if (!prisma) {
            return NextResponse.json({ error: "Database connection failed" }, { status: 500 })
        }

        await prisma.userInfraction.delete({
            where: { id },
        })

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error(`[VectoBeat] Failed to revoke infraction ${id}:`, error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
