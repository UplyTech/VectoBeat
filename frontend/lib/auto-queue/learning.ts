/** Learns which songs follow each other on a server. */
import { getPrismaClient, handlePrismaError } from "../prisma"

export type TrackMetadata = {
    title: string
    artist: string
    genre?: string
    source?: string
    sourceId?: string
    duration?: number
    album?: string
    thumbnail?: string
}

/**
 * Records a track playback event and updates learning data.
 * @param current Metadata of the track that just started.
 * @param previous Metadata of the track that played immediately before (optional).
 * @param guildId Discord Guild ID (optional).
 */
export async function recordTrackPlayback(
    current: TrackMetadata,
    previous?: TrackMetadata | null,
    guildId?: string | null,
) {
    const prisma = getPrismaClient()
    if (!prisma) return

    try {
        // 1. Ensure current track exists in DB
        const currentTrack = await prisma.musicTrack.upsert({
            where: {
                source_sourceId: {
                    source: current.source || "unknown",
                    sourceId: current.sourceId || current.title + current.artist,
                },
            },
            update: {
                title: current.title,
                artist: current.artist,
                genre: current.genre || undefined,
                metadata: current as any,
            },
            create: {
                title: current.title,
                artist: current.artist,
                genre: current.genre,
                source: current.source || "unknown",
                sourceId: current.sourceId || current.title + current.artist,
                metadata: current as any,
            },
        })

        // 2. If there's a previous track, record the relationship
        if (previous) {
            const prevTrack = await prisma.musicTrack.findUnique({
                where: {
                    source_sourceId: {
                        source: previous.source || "unknown",
                        sourceId: previous.sourceId || previous.title + previous.artist,
                    },
                },
            })

            if (prevTrack) {
                await prisma.musicRecommendation.upsert({
                    where: {
                        fromTrackId_toTrackId: {
                            fromTrackId: prevTrack.id,
                            toTrackId: currentTrack.id,
                        },
                    },
                    update: {
                        weight: { increment: 1.0 },
                        lastPlayedAt: new Date(),
                    },
                    create: {
                        fromTrackId: prevTrack.id,
                        toTrackId: currentTrack.id,
                        weight: 1.0,
                        lastPlayedAt: new Date(),
                    },
                })

                // Log the learning event
                await prisma.musicLearningLog.create({
                    data: {
                        guildId,
                        event: "learned_relation",
                        details: `Learned relationship: "${prevTrack.title}" -> "${currentTrack.title}"`,
                    },
                })
            }
        }

        // 3. Update genre if it was missing and now present
        if (current.genre && !currentTrack.genre) {
            await prisma.musicLearningLog.create({
                data: {
                    guildId,
                    event: "identified_genre",
                    details: `Identified genre for "${currentTrack.title}": ${current.genre}`,
                },
            })
        }

    } catch (error) {
        console.error("[AutoQueue] Failed to record playback:", error)
        handlePrismaError(error)
    }
}
