import { NextRequest, NextResponse } from "next/server"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import {
  getGuildSubscriptionTier,
  getSuccessPodRequests,
  recordSuccessPodRequest,
  type SuccessPodRequestRecord,
} from "@/lib/db"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { setting } from "@/lib/settings"
import type { MembershipTier } from "@/lib/memberships"
import { recipientLanguage } from "@/lib/email-language"
import { renderDetailsEmail } from "@/lib/email-templates"
import { pick, type Words } from "@/lib/i18n/translate"
import { sendNotificationEmail } from "@/lib/mailer"

const receiver = () => setting("SUCCESS_POD_EMAIL") || setting("SMTP_FROM") || "support@uplytech.de"

const sanitize = (value?: string | null, max = 255) => {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  return trimmed.slice(0, max)
}

type RouteDeps = {
  verifyAccess?: typeof verifyControlPanelGuildAccess
  fetchTier?: typeof getGuildSubscriptionTier
  fetchRequests?: typeof getSuccessPodRequests
  saveRequest?: typeof recordSuccessPodRequest
  mail?: typeof sendNotificationEmail
}

export const createSuccessPodHandlers = (deps: RouteDeps = {}) => {
  const verifyAccess = deps.verifyAccess ?? verifyControlPanelGuildAccess
  const fetchTier = deps.fetchTier ?? getGuildSubscriptionTier
  const fetchRequests = deps.fetchRequests ?? getSuccessPodRequests
  const saveRequest = deps.saveRequest ?? recordSuccessPodRequest
  const mail = deps.mail ?? sendNotificationEmail

  const getHandler = async (request: NextRequest) => {
    try {
      const guildId = sanitize(request.nextUrl.searchParams.get("guildId"), 32)
      const discordId = sanitize(request.nextUrl.searchParams.get("discordId"), 32)
      if (!guildId || !discordId) {
        return NextResponse.json({ error: "guildId_and_discordId_required" }, { status: 400 })
      }
      // The caller must hold the guild (own active subscription or Discord admin),
      // not just a valid session or user key for their own discordId.
      const access = await verifyAccess(request, discordId, guildId)
      if (!access.ok) {
        return NextResponse.json({ error: access.code }, { status: access.status })
      }
      const tier = (await fetchTier(guildId)) as MembershipTier
      const plan = getPlanCapabilities(tier)
      if (!plan.features.successPod) {
        return NextResponse.json({ error: "plan_required" }, { status: 403 })
      }
      const requests = await fetchRequests(guildId, 15)
      return NextResponse.json({ requests })
    } catch (error) {
      console.error("[VectoBeat] Failed to load success pod requests:", error)
      return NextResponse.json({ error: "unable_to_load_requests" }, { status: 500 })
    }
  }

  const postHandler = async (request: NextRequest) => {
    try {
      const body = await request.json()
      const guildId = sanitize(body?.guildId, 32)
      const discordId = sanitize(body?.discordId, 32)
      const guildName = sanitize(body?.guildName, 120) || "Unnamed Guild"
      const contact = sanitize(body?.contact, 120)
      const summary = sanitize(body?.summary, 3000)
      if (!guildId || !discordId || !summary) {
        return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
      }
      // The caller must hold the guild (own active subscription or Discord admin),
      // not just a valid session or user key for their own discordId.
      const access = await verifyAccess(request, discordId, guildId)
      if (!access.ok) {
        return NextResponse.json({ error: access.code }, { status: access.status })
      }
      const tier = (await fetchTier(guildId)) as MembershipTier
      const plan = getPlanCapabilities(tier)
      if (!plan.features.successPod) {
        return NextResponse.json({ error: "plan_required" }, { status: 403 })
      }
      const requestRecord = await saveRequest({
        guildId,
        guildName,
        contact,
        summary,
        createdBy: discordId,
        source: "control panel",
        tier,
      })
      if (!requestRecord) {
        return NextResponse.json({ error: "unable_to_create_request" }, { status: 500 })
      }

      await notifySuccessPodEmail(requestRecord, { guildName, contact }, mail)

      return NextResponse.json({ request: requestRecord })
    } catch (error) {
      console.error("[VectoBeat] Failed to submit success pod request:", error)
      return NextResponse.json({ error: "server_error" }, { status: 500 })
    }
  }

  return { GET: getHandler, POST: postHandler }
}

const defaultHandlers = createSuccessPodHandlers()
export const GET = defaultHandlers.GET
export const POST = defaultHandlers.POST

export const notifySuccessPodEmail = async (
  request: SuccessPodRequestRecord,
  metadata: { guildName: string; contact: string },
  mailer: typeof sendNotificationEmail = sendNotificationEmail,
) => {
  try {
    const language = await recipientLanguage({ email: receiver() })
    const say = <T,>(words: Words<T>) => pick(words, language)
    const title = say({ en: `Request to the success pod: ${metadata.guildName}`, de: `Anfrage an das Betreuungsteam: ${metadata.guildName}` })
    const html = renderDetailsEmail({
      language,
      title,
      rows: [
        [say({ en: "Server", de: "Server" }), `${metadata.guildName} (${request.guildId})`],
        [say({ en: "Plan", de: "Plan" }), request.tier ?? "enterprise"],
        [say({ en: "Contact", de: "Kontakt" }), metadata.contact || request.contact || say({ en: "not given", de: "nicht angegeben" })],
      ],
      message: request.summary,
      footer: say({ en: "Sent from the Control Panel.", de: "Aus dem Control Panel gesendet." }),
    })
    await mailer({
      about: "needed",
      to: receiver(),
      subject: title,
      preview: request.summary.slice(0, 120),
      html,
    })
  } catch (error) {
    console.error("[VectoBeat] Failed to send success pod email:", error)
  }
}
