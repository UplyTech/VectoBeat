import { type NextRequest, NextResponse } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import { getApiKeySecrets } from "@/lib/api-keys"
import { getQueueSnapshot, setQueueSnapshot } from "@/lib/queue-sync-store"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { emitQueueUpdate } from "@/lib/server-settings-sync"
import type { QueueSnapshot } from "@/types/queue-sync"

const AUTH_TOKEN_TYPES = ["queue_sync", "control_panel", "status_api", "status_events"]

type QueueReadDeps = {
    verifyAccess?: typeof verifyControlPanelGuildAccess
    loadSnapshot?: typeof getQueueSnapshot
}

/**
 * Initial snapshot for the control panel's queue view (QueueSyncPanel). Same
 * guild check as the queue:join socket room: a signed-in user with access to
 * that guild. The bot only writes (POST).
 */
export const createQueueReadHandler = (deps: QueueReadDeps = {}) => {
    const verifyAccess = deps.verifyAccess ?? verifyControlPanelGuildAccess
    const loadSnapshot = deps.loadSnapshot ?? getQueueSnapshot

    return async (request: NextRequest) => {
        const guildId = request.nextUrl.searchParams.get("guildId")?.trim() ?? ""
        const discordId = request.nextUrl.searchParams.get("discordId")?.trim() ?? ""
        if (!guildId || !discordId) {
            return NextResponse.json({ error: "guildId_and_discordId_required" }, { status: 400 })
        }

        const access = await verifyAccess(request, discordId, guildId)
        if (!access.ok) {
            return NextResponse.json({ error: access.code }, { status: access.status })
        }

        const snapshot = await loadSnapshot(guildId)
        if (!snapshot) {
            return NextResponse.json({ error: "no_data" }, { status: 404 })
        }
        return NextResponse.json(snapshot, { headers: { "Cache-Control": "no-store" } })
    }
}

export const GET = createQueueReadHandler()

type QueueWriteDeps = {
    store?: typeof setQueueSnapshot
    announce?: typeof emitQueueUpdate
}

/** The bot sends every change here. It is stored and passed on to everyone who has the player open. */
export const createQueueWriteHandler = (deps: QueueWriteDeps = {}) => async (request: NextRequest) => {
    const store = deps.store ?? setQueueSnapshot
    const announce = deps.announce ?? emitQueueUpdate
    const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: true })
    if (!authorizeRequest(request, secrets, { allowLocalhost: true })) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    }

    let payload: unknown
    try {
        payload = await request.json()
    } catch {
        return NextResponse.json({ error: "invalid_json" }, { status: 400 })
    }

    if (!payload || typeof payload !== "object") {
        return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
    }

    const body = payload as Record<string, unknown>
    const guildId = typeof body.guildId === "string" ? body.guildId.trim() : ""
    if (!guildId) {
        return NextResponse.json({ error: "guildId_required" }, { status: 400 })
    }

    const snapshot: QueueSnapshot = {
        guildId,
        nowPlaying: (body.nowPlaying as QueueSnapshot["nowPlaying"]) ?? null,
        queue: Array.isArray(body.queue) ? (body.queue as QueueSnapshot["queue"]) : [],
        paused: typeof body.paused === "boolean" ? body.paused : false,
        volume: typeof body.volume === "number" ? body.volume : null,
        updatedAt: typeof body.updatedAt === "string" ? body.updatedAt : new Date().toISOString(),
    }

    try {
        await store(snapshot)
        // The bot does not wait for the browsers. A failure is in the log of the sender.
        void announce(snapshot)
        return NextResponse.json({ ok: true })
    } catch (error) {
        console.error("[VectoBeat] Queue sync ingest failed:", error)
        return NextResponse.json({ error: "unavailable" }, { status: 500 })
    }
}

export const POST = createQueueWriteHandler()
