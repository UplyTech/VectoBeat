"use client"

/** Server, mail and consent for an order. */
import { useState } from "react"
import Link from "next/link"
import { apiClient } from "@/lib/api-client"
import { AGE_CONFIRMATION_COPY, EARLY_START_COPY, ORDER_BUTTON_COPY } from "@/lib/legal/checkout"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { legalHref, useText, useUiLanguage } from "@/lib/ui-language"
import { EMAIL, authHeaders, storedToken, type SessionData, type SessionGuild } from "./order-parts"
import { OrderSum } from "./order-sum"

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
      <OrderSum plan={plan} price={price} amount={amount} yearly={yearly} />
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
