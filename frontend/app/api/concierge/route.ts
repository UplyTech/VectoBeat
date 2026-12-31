import { NextResponse, type NextRequest } from "next/server"
import { verifyRequestForUser } from "@/lib/auth"
import {
  getGuildSubscriptionTier,
  recordConciergeRequest,
  getConciergeUsage,
  getServerSettings,
  getUserSubscriptions,
} from "@/lib/db"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { recipientLanguage } from "@/lib/email-language"
import { renderDetailsEmail } from "@/lib/email-templates"
import { pick, type Words } from "@/lib/i18n/translate"
import { sendNotificationEmail } from "@/lib/mailer"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { setting } from "@/lib/settings"

const receiver = () => setting("SUCCESS_POD_EMAIL") || setting("SMTP_FROM") || "support@uplytech.de"

const sanitize = (value?: string, max = 500) => {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  return trimmed.slice(0, max)
}

type RouteDeps = {
  verifyUser?: typeof verifyRequestForUser
  fetchUserSubscriptions?: typeof getUserSubscriptions
  fetchGuildTier?: typeof getGuildSubscriptionTier
  fetchUsage?: typeof getConciergeUsage
  saveRequest?: typeof recordConciergeRequest
  fetchSettings?: typeof getServerSettings
  notify?: typeof sendNotificationEmail
}

export const createConciergeHandlers = (deps: RouteDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const fetchUserSubscriptions = deps.fetchUserSubscriptions ?? getUserSubscriptions
  const fetchGuildTier = deps.fetchGuildTier ?? getGuildSubscriptionTier
  const fetchUsage = deps.fetchUsage ?? getConciergeUsage
  const saveRequest = deps.saveRequest ?? recordConciergeRequest
  const fetchSettings = deps.fetchSettings ?? getServerSettings
  const notify = deps.notify ?? sendNotificationEmail

  const getHandler = async (request: NextRequest) => {
    const guildId = sanitize(request.nextUrl.searchParams.get("guildId") ?? undefined, 32)
    const discordId = sanitize(request.nextUrl.searchParams.get("discordId") ?? undefined, 32)
    if (!guildId || !discordId) {
      return NextResponse.json({ error: "guildId_and_discordId_required" }, { status: 400 })
    }

    const membership = await verifyControlPanelGuildAccess(request, discordId, guildId, { verifyUser, fetchSubscriptions: fetchUserSubscriptions, fetchTier: fetchGuildTier })
    if (!membership.ok) return NextResponse.json({ error: membership.code }, { status: membership.status })

    const plan = getPlanCapabilities(membership.tier)
    if (!plan.features.concierge) {
      return NextResponse.json({ error: "plan_required" }, { status: 403 })
    }
    const usage = await fetchUsage(guildId, 30, plan.limits.conciergeHours ?? null)
    return NextResponse.json({ usage, tier: membership.tier })
  }

  const postHandler = async (request: NextRequest) => {
    try {
      const body = await request.json()
      const guildId = sanitize(body?.guildId, 32)
      const discordId = sanitize(body?.discordId, 32)
      const guildName = sanitize(body?.guildName, 120) || "Unnamed Guild"
      const contact = sanitize(body?.contact, 120)
      const summary = sanitize(body?.summary, 2000)
      const requestedHours = Number(body?.hours)

      if (!guildId || !discordId || !summary) {
        return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
      }

      const membership = await verifyControlPanelGuildAccess(request, discordId, guildId, { verifyUser, fetchSubscriptions: fetchUserSubscriptions, fetchTier: fetchGuildTier })
      if (!membership.ok) return NextResponse.json({ error: membership.code }, { status: membership.status })

      const plan = getPlanCapabilities(membership.tier)
      if (!plan.features.concierge) {
        return NextResponse.json({ error: "plan_required" }, { status: 403 })
      }
      const settings = await fetchSettings(guildId)
      const usage = await fetchUsage(guildId, 30, plan.limits.conciergeHours ?? null)
      const allowedHours =
        typeof requestedHours === "number" && Number.isFinite(requestedHours) ? Math.max(1, requestedHours) : 1
      const hours =
        plan.limits.conciergeHours === null
          ? Math.max(1, Math.min(8, allowedHours))
          : Math.max(1, Math.min(plan.limits.conciergeHours, allowedHours))
    if (plan.limits.conciergeHours !== null && usage.remaining !== null && usage.remaining - hours < 0) {
      return NextResponse.json(
        { error: "quota_exceeded", remaining: usage.remaining, total: usage.total },
        { status: 429 },
      )
    }

    const record = await saveRequest({
      guildId,
      tier: membership.tier,
      contact,
      summary,
      hours,
    })

    const language = await recipientLanguage({ email: receiver() })
    const say = <T,>(words: Words<T>) => pick(words, language)
    const title = say({ en: `Request for personal help: ${guildName}`, de: `Anfrage für persönliche Hilfe: ${guildName}` })
    const html = renderDetailsEmail({
      language,
      title,
      rows: [
        [say({ en: "Request", de: "Anfrage" }), record?.id ?? say({ en: "not saved", de: "nicht gespeichert" })],
        [say({ en: "Server", de: "Server" }), `${guildName} (${guildId})`],
        [say({ en: "Plan", de: "Plan" }), membership.tier],
        [say({ en: "Contact", de: "Kontakt" }), contact || say({ en: "not given", de: "nicht angegeben" })],
        [say({ en: "Hours", de: "Stunden" }), hours],
      ],
      message: summary,
      footer: say({ en: "Sent from the Control Panel.", de: "Aus dem Control Panel gesendet." }),
    })
      const mailFrom =
        typeof (settings as any)?.mailFromAddress === "string" && (settings as any).mailFromAddress?.trim()
          ? (settings as any).mailFromAddress.trim()
          : undefined
      await notify({
        about: "needed",
        to: receiver(),
        subject: title,
        preview: summary.slice(0, 120),
        html,
        from: mailFrom,
      })

      const nextUsage = await fetchUsage(guildId, 30, plan.limits.conciergeHours ?? null)

      return NextResponse.json({
        ok: true,
        requestId: record?.id ?? null,
        usage: nextUsage,
      })
    } catch (error) {
      console.error("[VectoBeat] Concierge request failed:", error)
      return NextResponse.json({ error: "server_error" }, { status: 500 })
    }
  }

  return { GET: getHandler, POST: postHandler }
}

const defaultHandlers = createConciergeHandlers()
export const GET = defaultHandlers.GET
export const POST = defaultHandlers.POST
