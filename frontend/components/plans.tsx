"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, Minus } from "lucide-react"
import { PlanNoticeButton, PlanNoticeProvider } from "@/components/plan-notice"
import { T } from "@/components/site/t"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiClient } from "@/lib/api-client"
import { DISCORD_BOT_INVITE_URL, buildDiscordLoginUrl } from "@/lib/config"
import { AGE_CONFIRMATION_COPY, EARLY_START_COPY, ORDER_BUTTON_COPY, PAYMENTS_SOON_COPY, checkoutTermsNotice } from "@/lib/legal/checkout"
import { MEMBERSHIP_TIERS, PRICE_ON_REQUEST_LABEL, isMembershipTier, isSelfServiceTier, type MembershipTier } from "@/lib/memberships"
import { usePrice } from "@/lib/money"
import { legalHref, useLocale, useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type SessionGuild = { id: string; name: string; isAdmin?: boolean }
type SessionData = {
  authenticated?: boolean
  id: string
  email?: string | null
  displayName?: string | null
  username?: string | null
  guilds?: SessionGuild[]
  tiers?: string[]
}

const TIERS = Object.keys(MEMBERSHIP_TIERS) as MembershipTier[]
/** One plan stands out, the others stay calm. */
const PAPER = {
  free: "bg-card",
  starter: "bg-card",
  pro: "on-orange bg-[#ff8a1e] text-[#1a0b02] [--border:#1a0b0250] [--foreground:#1a0b02] [--primary:#1a0b02] lg:-my-4 lg:py-10",
  enterprise: "bg-card",
} as const satisfies Record<MembershipTier, string>
const EMAIL = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/

const TERMS_NOTICE = {
  monthly: { en: checkoutTermsNotice("en", "monthly"), de: checkoutTermsNotice("de", "monthly") },
  yearly: { en: checkoutTermsNotice("en", "yearly"), de: checkoutTermsNotice("de", "yearly") },
}

const storedToken = () => {
  try {
    return window.localStorage.getItem("discord_token")
  } catch {
    return null
  }
}
const authHeaders = (token: string | null): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {})

/**
 * The four plans. Starter and Pro open a short order dialog that leads to Stripe.
 * `paymentsEnabled` comes from the server (PAYMENTS_ENABLED, lib/payments.ts).
 * Off (default): both are shown with a note instead of an order button.
 */
export function Plans({ compact = false, paymentsEnabled = false }: { compact?: boolean; paymentsEnabled?: boolean }) {
  const text = useText()
  const [yearly, setYearly] = useState(false)
  const [session, setSession] = useState<SessionData | null>(null)
  const [order, setOrder] = useState<MembershipTier | null>(null)

  useEffect(() => {
    if (compact) return
    apiClient<SessionData>("/api/verify-session", { headers: authHeaders(storedToken()), credentials: "include" })
      .then((data) => data?.authenticated && setSession(data))
      .catch(() => undefined)
  }, [compact])

  const { price, euro, converted, date } = usePrice()
  const locale = useLocale()
  const owned = Math.max(-1, ...(session?.tiers ?? []).map((tier) => (isMembershipTier(tier) ? TIERS.indexOf(tier) : -1)))

  return (
    <PlanNoticeProvider>
      <div role="group" aria-label={text({ en: "Billing period", de: "Abrechnung" })} className="mb-8 inline-flex rounded-lg border border-border bg-card p-1">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={yearly === value}
            onClick={() => setYearly(value)}
            className={cn("min-h-10 rounded-md px-4 text-base font-semibold transition-colors", yearly === value ? "bg-foreground/12 text-foreground" : "text-foreground/60 hover:text-foreground")}
          >
            {value ? text({ en: "Yearly, 16% off", de: "Jährlich, 16 % günstiger" }) : text({ en: "Monthly", de: "Monatlich" })}
          </button>
        ))}
      </div>

      {/* On phones side by side, the next one looks in from the right. */}
      <div className="relative -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:p-0 lg:grid-cols-4">
        {TIERS.map((id, index) => {
          const tier = MEMBERSHIP_TIERS[id]
          const amount = yearly ? tier.yearlyPrice : tier.monthlyPrice
          const action = cn("btn w-full", tier.highlighted ? "btn-flow" : "btn-line")
          return (
            <article key={id} id={id} className={cn("flex w-[80vw] max-w-[340px] shrink-0 scroll-mt-24 snap-start flex-col p-6 sm:w-auto sm:max-w-none shadow-[0_18px_44px_rgba(8,2,20,.4)]", PAPER[id])}>
              <div className="flex min-h-7 items-center justify-between gap-2">
                <h3 className="font-display text-3xl font-extrabold">{tier.name}</h3>
                {tier.highlighted && <span className="bg-[#1a0b02] px-2.5 py-1 text-sm font-bold text-white">{text({ en: "Recommended", de: "Empfohlen" })}</span>}
              </div>
              <p className="mt-4 min-h-[4.6rem]">
                <span className={cn("block font-display font-extrabold leading-none", amount === null ? "pt-2.5 text-[1.7rem]" : "text-[2.6rem]")}>{amount === null ? <T>{PRICE_ON_REQUEST_LABEL}</T> : price(amount)}</span>
                {Boolean(amount) && <span className="mt-1.5 block text-foreground/80">{yearly ? text({ en: "a year", de: "im Jahr" }) : text({ en: "a month", de: "im Monat" })}</span>}
                {Boolean(amount) && converted && <span className="block text-sm text-foreground/80">{text({ en: `Billed as ${euro(amount!)}`, de: `Abgerechnet werden ${euro(amount!)}` })}</span>}
              </p>
              <p className="mt-1 min-h-12 text-base text-foreground/85">
                <T>{tier.description}</T>
              </p>
              <div className="mt-5">
                {id === "free" ? (
                  <a href={DISCORD_BOT_INVITE_URL} target="_blank" rel="noopener noreferrer" className={action}>
                    <T>{tier.cta}</T>
                  </a>
                ) : isSelfServiceTier(id) && !paymentsEnabled ? (
                  <>
                    <PlanNoticeButton className="w-full" />
                    <p data-payments-soon className="mt-2 text-center text-base text-foreground/80">
                      {text(PAYMENTS_SOON_COPY)}
                    </p>
                  </>
                ) : isSelfServiceTier(id) && !compact ? (
                  <button type="button" onClick={() => setOrder(id)} className={action}>
                    <T>{owned >= 0 && index > owned ? `Upgrade to ${tier.name}` : tier.cta}</T>
                  </button>
                ) : (
                  <Link href={isSelfServiceTier(id) ? `/pricing#${id}` : "/enterprise"} className={action}>
                    <T>{tier.cta}</T>
                  </Link>
                )}
              </div>
              <ul className="mt-6 space-y-2.5 border-t border-border/70 pt-5 text-base">
                {(compact ? tier.features.filter((feature) => feature.included).slice(0, 4) : tier.features).map((feature) => (
                  <li key={feature.name} className={cn("flex gap-2.5", feature.included ? "text-foreground" : "text-foreground/70")}>
                    {feature.included ? <Check size={18} className="mt-0.5 shrink-0 text-primary" /> : <Minus size={18} className="mt-0.5 shrink-0" />}
                    <span>
                      {!feature.included && !("value" in feature && feature.value) && <span className="sr-only">{text({ en: "Not included: ", de: "Nicht enthalten: " })}</span>}
                      <T>{feature.name}</T>
                      {"value" in feature && feature.value && (
                        <span className="block text-sm text-foreground/75">
                          <T>{feature.value}</T>
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          )
        })}
      </div>

      {converted && date && (
        <p className="mt-5 text-base text-foreground/60">
          {text({
            en: `Converted with the European Central Bank's rate of ${new Date(date).toLocaleDateString(locale, { dateStyle: "long", timeZone: "UTC" })}. You pay in euro, your bank may use a slightly different rate.`,
            de: `Umgerechnet mit dem Kurs der Europäischen Zentralbank vom ${new Date(date).toLocaleDateString(locale, { dateStyle: "long", timeZone: "UTC" })}. Bezahlt wird in Euro, deine Bank kann etwas anders umrechnen.`,
          })}
        </p>
      )}

      {order && paymentsEnabled && <OrderDialog tier={order} yearly={yearly} price={euro} session={session} onClose={() => setOrder(null)} />}
    </PlanNoticeProvider>
  )
}

function OrderDialog({ tier, yearly, price, session, onClose }: { tier: MembershipTier; yearly: boolean; price: (amount: number) => string; session: SessionData | null; onClose: () => void }) {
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

/** The order itself: server, invoice address, confirmations, summary and the order button (§ 312j BGB). */
export function OrderForm({ tier, yearly, price, session, guilds }: { tier: MembershipTier; yearly: boolean; price: (amount: number) => string; session: SessionData; guilds: SessionGuild[] }) {
  const language = useUiLanguage()
  const text = useText()
  const age = text(AGE_CONFIRMATION_COPY)
  const early = text(EARLY_START_COPY)
  const [guildId, setGuildId] = useState(guilds[0]?.id ?? "")
  const [email, setEmail] = useState(session.email ?? "")
  const [adult, setAdult] = useState(false)
  const [earlyStart, setEarlyStart] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** This server has a plan already; a second one would be charged on top. */
  const [taken, setTaken] = useState(false)
  const plan = MEMBERSHIP_TIERS[tier]
  const amount = (yearly ? plan.yearlyPrice : plan.monthlyPrice) ?? 0

  const order = async () => {
    // Paid plans from 18 only (terms § 3). The server refuses without it, too.
    if (!adult) return setError(age.required)
    // Start before the withdrawal period ends (§ 356 Abs. 4 BGB). The server refuses without it, too.
    if (!earlyStart) return setError(early.required)
    if (!EMAIL.test(email.trim())) return setError(text({ en: "Please enter a valid email address.", de: "Bitte gib eine gültige E-Mail-Adresse ein." }))
    const guild = guilds.find((entry) => entry.id === guildId) ?? guilds[0]
    if (!guild) return
    setBusy(true)
    setError(null)
    try {
      const { url } = await apiClient<{ url?: string }>("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders(storedToken()) },
        body: JSON.stringify({
          tierId: tier,
          billingCycle: yearly ? "yearly" : "monthly",
          customerEmail: email.trim(),
          discordId: session.id,
          guildId: guild.id,
          guildName: guild.name,
          customerName: session.displayName || session.username || null,
          locale: language,
          ageConfirmed: true,
          earlyStartConfirmed: true,
        }),
      })
      if (!url) throw new Error("No checkout address")
      window.location.href = url
    } catch (failure) {
      console.error("[VectoBeat] Checkout failed:", failure)
      if (failure instanceof Error && failure.message === "plan_exists") {
        setBusy(false)
        return setTaken(true)
      }
      if (failure instanceof Error && failure.message === "plan_of_someone_else") {
        setBusy(false)
        return setError(text({ en: "Somebody else already pays a plan for this server. Only that person can change it.", de: "Für diesen Server zahlt schon jemand anderes einen Plan. Nur diese Person kann ihn ändern." }))
      }
      setError(failure instanceof Error && failure.message !== "No checkout address" ? failure.message : text({ en: "The payment page did not open. Please try again.", de: "Die Bezahlseite hat sich nicht geöffnet. Bitte versuch es noch einmal." }))
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4">
      <label className="grid gap-1.5 text-base font-medium">
        {text({ en: "Server", de: "Server" })}
        <select value={guildId} onChange={(event) => { setGuildId(event.target.value); setTaken(false) }} className="field">
          {guilds.map((guild) => (
            <option key={guild.id} value={guild.id}>
              {guild.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-base font-medium">
        {text({ en: "Email for the invoice", de: "E-Mail für die Rechnung" })}
        <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="field" />
      </label>
      <label className="flex items-start gap-3 text-base">
        <input id="plan-age-confirmation" type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} aria-describedby="plan-age-hint" className="mt-1 size-4 shrink-0 accent-primary" />
        <span>{age.label}</span>
      </label>
      <label className="flex items-start gap-3 text-base">
        <input id="plan-early-start-confirmation" type="checkbox" checked={earlyStart} onChange={(event) => setEarlyStart(event.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" />
        <span>{early.label}</span>
      </label>
      <p id="plan-age-hint" className="text-sm text-foreground/60">
        {age.hint}{" "}
        <a href={legalHref("/terms", language)} className="text-primary underline underline-offset-2">
          {age.terms}
        </a>
        {" · "}
        <a href={legalHref("/widerrufsbelehrung", language)} className="text-primary underline underline-offset-2">
          {age.withdrawal}
        </a>
      </p>
      {/* § 312j Abs. 2 BGB: what is ordered, price, term and cancellation right above the button. */}
      <div data-order-summary className="rounded-lg border border-border bg-background p-4 text-base">
        <p className="font-semibold">
          VectoBeat {plan.name}, {price(amount)} {yearly ? text({ en: "a year", de: "im Jahr" }) : text({ en: "a month", de: "im Monat" })}
        </p>
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-foreground/75">
          {plan.value.map((entry) => (
            <li key={entry}>
              <T>{entry}</T>
            </li>
          ))}
        </ul>
        <p id="plan-term-notice" className="mt-3 text-foreground/75">
          {text(TERMS_NOTICE[yearly ? "yearly" : "monthly"])}
        </p>
      </div>
      {taken && (
        <p role="alert" className="border-l-2 border-primary pl-4 text-base">
          {text({ en: "This server already has a plan. ", de: "Dieser Server hat schon einen Plan. " })}
          <Link href="/account#billing" className="text-primary underline underline-offset-4">{text({ en: "Change it in your account", de: "Wechsle ihn in deinem Konto" })}</Link>
          {text({ en: ", there you see the new price before you confirm.", de: ", dort siehst du vor der Bestätigung den neuen Preis." })}
        </p>
      )}
      {error && (
        <p role="alert" className="text-base font-medium text-red-400">
          {error}
        </p>
      )}
      <button type="button" disabled={busy} onClick={() => void order()} className="btn btn-flow disabled:opacity-60">
        {busy ? text({ en: "Opening Stripe …", de: "Stripe wird geöffnet …" }) : text(ORDER_BUTTON_COPY)}
      </button>
    </div>
  )
}
