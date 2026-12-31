import type Stripe from "stripe"
import { MEMBERSHIP_TIERS, normalizeTierId } from "../memberships"
import { FOLLOW_UP_MARKER } from "../yearly-follow-up"
import { periodEnd } from "../stripe-period"
import { escapeMarkdown as md, renderMarkdownEmail } from "../email-templates"
import { SUPPORT_EMAIL } from "../legal/company"
import type { sendNotificationEmail } from "../mailer"
import { TeamError } from "../team/errors"
import type { Db } from "../team/tickets"
import { logError } from "../utils/error-handling"

/**
 * UplyTech may also end a plan that somebody has bought. Stripe comes first: only when
 * nothing more will be charged there, the plan ends here. If Stripe does not answer,
 * nothing has changed on either side.
 */
export type When = "period_end" | "now"
export type EndStripe = {
  subscriptions: {
    retrieve: (_id: string) => Promise<Stripe.Subscription>
    update: (_id: string, _params: { cancel_at_period_end: true }) => Promise<unknown>
    cancel: (_id: string) => Promise<unknown>
  }
  subscriptionSchedules: { retrieve: (_id: string) => Promise<{ metadata?: Record<string, string> | null }>; release: (_id: string) => Promise<unknown> }
}

/** Rows set by the team by hand have no subscription at Stripe. */
export const atStripe = (id: unknown): id is string => typeof id === "string" && id.startsWith("sub_")
const OVER = new Set(["canceled", "incomplete_expired"])

/** Returns the day until which the time is paid, or null when Stripe names none. */
export const endAtStripe = async (id: string, when: When, stripe: EndStripe): Promise<Date | null> => {
  try {
    const subscription = await stripe.subscriptions.retrieve(id)
    const paidUntil = periodEnd(subscription)
    if (OVER.has(subscription.status)) return paidUntil
    if (when === "now") {
      await stripe.subscriptions.cancel(id)
      return paidUntil
    }
    const schedule = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id
    if (schedule) {
      // Ours only makes a yearly plan monthly after its first year. Any other one was set up by hand for a reason.
      if ((await stripe.subscriptionSchedules.retrieve(schedule)).metadata?.followUp !== FOLLOW_UP_MARKER) throw new TeamError(409, "foreign_schedule")
      await stripe.subscriptionSchedules.release(schedule)
    }
    if (!subscription.cancel_at_period_end) await stripe.subscriptions.update(id, { cancel_at_period_end: true })
    return paidUntil
  } catch (error) {
    if (error instanceof TeamError) throw error
    logError("[VectoBeat] Plan not ended at Stripe:", new Error(error instanceof Error ? error.name : "unknown"))
    throw new TeamError(502, "service_away")
  }
}

/** Whoever pays must hear about it. Language and address come from the account. */
export const tellBuyer = async (input: { row: Db; endsAt: Date; when: When; reason: string }, db: Db, send?: typeof sendNotificationEmail) => {
  const { row, endsAt, when, reason } = input
  try {
    const [contact, likes]: [Db | null, Db | null] = await Promise.all([db.userContact.findUnique({ where: { discordId: row.discordId } }), db.userPreference.findUnique({ where: { discordId: row.discordId } })])
    if (!contact?.email) return
    const de = !likes?.preferredLanguage || String(likes.preferredLanguage).toLowerCase().startsWith("de")
    const plan = MEMBERSHIP_TIERS[normalizeTierId(row.tier)].name
    const server = String(row.guildName ?? row.guildId)
    const day = new Intl.DateTimeFormat(de ? "de-DE" : "en-GB", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(endsAt)
    const title = de ? `Dein Plan endet am ${day}` : `Your plan ends on ${day}`
    const body = (safe: (_value: string) => string) => [
      de ? `wir beenden den Plan ${plan} für „${safe(server)}“ zum ${day}.` : `we are ending the plan ${plan} for “${safe(server)}” on ${day}.`,
      reason && (de ? `Grund: ${safe(reason)}` : `Reason: ${safe(reason)}`),
      de ? "Danach wird nichts mehr abgebucht. Der Server läuft auf Free weiter, deine Playlists und Einstellungen bleiben gespeichert." : "Nothing is charged after that. The server goes on with Free, your playlists and settings stay saved.",
      when === "now" && (de ? `Für die Zeit, die du schon bezahlt hast, melden wir uns wegen der Erstattung.` : `We will contact you about a refund for the time you have already paid.`),
      de ? `Fragen dazu? Schreib uns an ${SUPPORT_EMAIL}.` : `Questions? Write to ${SUPPORT_EMAIL}.`,
    ].filter(Boolean).join("\n\n")
    const mail = send ?? (await import("../mailer")).sendNotificationEmail
    await mail({ about: "needed", to: String(contact.email), subject: title, preview: title, text: body((value) => value), html: renderMarkdownEmail({ language: de ? "de" : "en", title, markdown: body(md) }) })
  } catch (error) {
    logError("[VectoBeat] Mail about the end of a plan not sent:", error)
  }
}
