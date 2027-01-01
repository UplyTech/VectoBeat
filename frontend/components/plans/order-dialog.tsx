"use client"

/** The window of an order. */
import { T } from "@/components/site/t"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DISCORD_BOT_INVITE_URL, buildDiscordLoginUrl } from "@/lib/config"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { useText } from "@/lib/ui-language"
import type { SessionData } from "./order-parts"
import { OrderForm } from "./order-form"

export function OrderDialog({ tier, yearly, price, session, onClose }: { tier: MembershipTier; yearly: boolean; price: (amount: number) => string; session: SessionData | null; onClose: () => void }) {
  const text = useText()
  const guilds = (session?.guilds ?? []).filter((guild) => guild.isAdmin)
  const plan = MEMBERSHIP_TIERS[tier]
  const amount = (yearly ? plan.yearlyPrice : plan.monthlyPrice) ?? 0

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-extrabold">
            {plan.name}, {price(amount)} {yearly ? text({ en: "a year", de: "im Jahr" }) : text({ en: "a month", de: "im Monat" })}
          </DialogTitle>
          <DialogDescription className="text-base">
            {text({ en: "The plan belongs to one server.", de: "Der Plan gehört zu einem Server." })}
          </DialogDescription>
        </DialogHeader>
        {!session ? (
          <a href={buildDiscordLoginUrl("/pricing")} className="btn btn-flow">
            {text({ en: "Sign in with Discord first", de: "Zuerst mit Discord anmelden" })}
          </a>
        ) : guilds.length === 0 ? (
          <>
            <p className="text-base text-foreground/75">{text({ en: "You do not manage a Discord server yet. Add the bot to your server first, then come back.", de: "Du verwaltest noch keinen Discord-Server. Hol den Bot zuerst auf deinen Server und komm dann zurück." })}</p>
            <a href={DISCORD_BOT_INVITE_URL} target="_blank" rel="noopener noreferrer" className="btn btn-flow">
              <T>Get it on my server</T>
            </a>
          </>
        ) : (
          <OrderForm tier={tier} yearly={yearly} price={price} session={session} guilds={guilds} />
        )}
      </DialogContent>
    </Dialog>
  )
}
