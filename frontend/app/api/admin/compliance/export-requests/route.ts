import { NextResponse, type NextRequest } from "next/server"
import { getPrismaClient } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"

export async function GET(req: NextRequest) {
    const guard = await requireTeam(req, "privacy", "see")
    if (!guard.ok) return guard.response

    try {
        const prisma = getPrismaClient()
        if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

        const requests = await prisma.dataExportRequest.findMany({
            orderBy: { createdAt: "desc" },
            take: 200,
        })

        return NextResponse.json(requests)
    } catch (error) {
        console.error("Get Data Export Requests Error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
