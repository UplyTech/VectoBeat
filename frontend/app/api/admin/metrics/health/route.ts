import { NextResponse, type NextRequest } from "next/server"
import { getPrismaClient } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"

export async function GET(req: NextRequest) {
    const guard = await requireTeam(req, "system", "see")
    if (!guard.ok) return guard.response

    try {
        const prisma = getPrismaClient()
        if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 500 })

        const snapshots = await prisma.botMetricSnapshot.findMany({
            orderBy: { recordedAt: "desc" },
            take: 100,
        })

        // The newest hundred, oldest first.
        return NextResponse.json(snapshots.reverse())
    } catch (error) {
        console.error("Get Health Metrics Error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
