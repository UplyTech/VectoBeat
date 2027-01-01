/** What was learned, in numbers. */
import { getPrismaClient, handlePrismaError } from "../prisma"

/**
 * Lists recent learning events for the admin UI.
 */
export async function listLearningLogs(limit = 50) {
    const prisma = getPrismaClient()
    if (!prisma) return []

    try {
        return prisma.musicLearningLog.findMany({
            orderBy: { createdAt: "desc" },
            take: limit,
        })
    } catch (error) {
        console.error("[AutoQueue] Failed to list learning logs:", error)
        handlePrismaError(error)
        return []
    }
}

/**
 * Gets general Auto Queue statistics.
 */
export async function getAutoQueueStats() {
    const prisma = getPrismaClient()
    if (!prisma) return null

    try {
        const [trackCount, relationCount, logCount] = await Promise.all([
            prisma.musicTrack.count(),
            prisma.musicRecommendation.count(),
            prisma.musicLearningLog.count()
        ])

        const topGenres = await prisma.musicTrack.groupBy({
            by: ["genre"],
            where: { genre: { not: null } },
            _count: { genre: true },
            orderBy: { _count: { genre: "desc" } },
            take: 5
        })

        return {
            trackCount,
            relationCount,
            logCount,
            topGenres: topGenres.map(g => ({ genre: g.genre, count: g._count.genre }))
        }
    } catch (error) {
        console.error("[AutoQueue] Failed to get stats:", error)
        handlePrismaError(error)
        return null
    }
}
