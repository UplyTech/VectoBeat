import { NextRequest, NextResponse } from "next/server"
import { getPrismaClient } from "@/lib/prisma"
import { requireTeam } from "@/lib/route-guards"

export async function GET(request: NextRequest) {
    try {
        const discordId = request.nextUrl.searchParams.get("discordId")
        if (!discordId) {
            return NextResponse.json({ error: "discordId is required" }, { status: 400 })
        }

        const guard = await requireTeam(request, "appeals", "see", discordId)
        if (!guard.ok) return guard.response

        const prisma = getPrismaClient()
        if (!prisma) {
            return NextResponse.json({ error: "Database connection failed" }, { status: 500 })
        }

        const appeals = await prisma.banAppeal.findMany({
            orderBy: { createdAt: "desc" },
            take: 100,
        })

        return NextResponse.json({ appeals })
    } catch (error) {
        console.error("[VectoBeat] Failed to fetch appeals:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
