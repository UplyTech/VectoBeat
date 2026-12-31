import { tierOfSubscription } from "@/lib/stripe-tier"
import { periodEnd, periodStart } from "@/lib/stripe-period"
import { type NextRequest, NextResponse } from "next/server"
import { verifyRequestForUser } from "@/lib/auth"
import {
  getServerTiers,
  getUserSubscriptions,
  getUserContact,
  upsertSubscription,
  type SubscriptionSummary,
} from "@/lib/db"
import { stripe } from "@/lib/stripe"

const centsToMonthly = (unitAmount?: number | null, interval?: string | null) => {
  if (!unitAmount) return 0
  const amount = unitAmount / 100
  if (interval === "year") {
    return amount / 12
  }
  return amount
}

// Only the customer already linked to this account. No lookup by email:
// whoever knows an address must not pull in that customer's subscriptions.
const resolveStripeCustomerId = async (discordId: string) => {
  const contact = await getUserContact(discordId)
  if (contact && "stripeCustomerId" in contact && contact.stripeCustomerId) {
    return { contact, stripeCustomerId: contact.stripeCustomerId }
  }
  return { contact, stripeCustomerId: null }
}

/** A Stripe subscription is synced into this account only if it names no other account. */
export const subscriptionBelongsTo = (metadata: Record<string, string | undefined> | null | undefined, discordId: string) => {
  const owner = (metadata?.discordId || metadata?.userId || "").trim()
  return !owner || owner === discordId
}

export const syncSubscriptionsFromStripe = async (discordId: string) => {
  const { stripeCustomerId } = await resolveStripeCustomerId(discordId)
  if (!stripeCustomerId) {
    return
  }

  const subscriptions = await stripe.subscriptions.list({
    customer: stripeCustomerId,
    status: "all",
    limit: 100,
    expand: ["data.items"],
  })

  await Promise.all(
    subscriptions.data
      .filter((subscription: any) => subscriptionBelongsTo(subscription.metadata, discordId))
      .map((subscription: any) => {
      const item = subscription.items.data[0]
      const price = item?.price
      const metadata = subscription.metadata || {}
      const monthlyPrice = centsToMonthly(price?.unit_amount, price?.recurring?.interval)
      const tierId = tierOfSubscription(subscription)
      const guildId = metadata.guildId || metadata.guild_id || discordId
      const guildName = metadata.guildName || metadata.guild_name || price?.nickname || null

      return upsertSubscription({
        id: subscription.id,
        discordId,
        guildId,
        guildName,
        stripeCustomerId,
        tier: tierId,
        status: subscription.status,
        monthlyPrice,
        currentPeriodStart: periodStart(subscription) ?? new Date(),
        currentPeriodEnd: periodEnd(subscription) ?? new Date(),
      })
    }),
  )
}

type RouteDeps = {
  verifyUser?: typeof verifyRequestForUser
  syncFromStripe?: typeof syncSubscriptionsFromStripe
  fetchSubscriptions?: typeof getUserSubscriptions
}

export const createSubscriptionsHandlers = (deps: RouteDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const syncFromStripe = deps.syncFromStripe ?? syncSubscriptionsFromStripe
  const fetchSubscriptions = deps.fetchSubscriptions ?? getUserSubscriptions

  const getHandler = async (request: NextRequest) => {
    try {
      const userId = request.nextUrl.searchParams.get("userId")

      if (!userId) {
        return NextResponse.json({ error: "User ID required" }, { status: 400 })
      }

      const auth = await verifyUser(request, userId)
      if (!auth.valid) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 })
      }

      try {
        await syncFromStripe(userId)
      } catch (syncError) {
        console.error("[VectoBeat] Failed to sync Stripe subscriptions:", syncError)
      }

      const managed = (auth.user?.guilds ?? []).filter((guild) => guild.isAdmin).map((guild) => String(guild.id))
      const [subscriptions, serverTiers] = await Promise.all([fetchSubscriptions(userId), getServerTiers(managed)])

      return NextResponse.json({
        subscriptions,
        /** Plans of the servers this person manages, whoever pays for them. */
        serverTiers,
        total: subscriptions.length,
        activeCount: subscriptions.filter((sub: SubscriptionSummary) => sub.status === "active").length,
      })
    } catch (error) {
      console.error("[VectoBeat] Get subscriptions error:", error)
      return NextResponse.json({ error: "Failed to fetch subscriptions" }, { status: 500 })
    }
  }

  const postHandler = async () =>
    NextResponse.json(
      { error: "Subscriptions are provisioned automatically after successful Stripe checkout." },
      { status: 405 },
    )

  return { GET: getHandler, POST: postHandler }
}

const defaultHandlers = createSubscriptionsHandlers()
export const GET = defaultHandlers.GET
export const POST = defaultHandlers.POST
