/** What the plans cost and when they renew. */
import type { Subscription } from "./subscription"

export const plansInNumbers = ({ overviewData, guildsWithBot, subscriptions }: { overviewData: any; guildsWithBot: any[]; subscriptions: Subscription[] }) => {
  const overviewActivePlans = overviewData?.subscriptions?.activeCount ?? guildsWithBot.length
  const overviewMonthlyTotal = overviewData?.subscriptions?.totalMonthly ?? guildsWithBot.reduce((sum, guild) => {
    const sub = subscriptions.find((s) => s.discordServerId === guild.id)
    return sum + (sub?.pricePerMonth ?? 0)
  }, 0)
  const overviewNextRenewal =
    overviewData?.subscriptions?.nextRenewal ||
    guildsWithBot.reduce<string | null>((soonest, guild) => {
      const sub = subscriptions.find((s) => s.discordServerId === guild.id)
      if (!sub) return soonest
      if (!soonest) return sub.currentPeriodEnd
      return new Date(soonest) > new Date(sub.currentPeriodEnd) ? sub.currentPeriodEnd : soonest
    }, null)
  const nextRenewalDate = overviewNextRenewal ? new Date(overviewNextRenewal) : null
  const renewSoon = nextRenewalDate ? nextRenewalDate.getTime() - Date.now() < 3 * 24 * 60 * 60 * 1000 : false
  const showPayNowButton = Boolean(nextRenewalDate && renewSoon)

  return { overviewActivePlans, overviewMonthlyTotal, showPayNowButton }
}
