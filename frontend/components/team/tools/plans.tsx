"use client"

import { useMemo, useState } from "react"
import { Numbers } from "@/components/admin/numbers"
import { Empty } from "@/components/panel/ui"
import type { Words } from "@/lib/i18n/translate"
import { MEMBERSHIP_TIERS, normalizeTierId } from "@/lib/memberships"
import { useLocale, useText } from "@/lib/ui-language"
import { AreaHeader, Choices, Line, SearchField, State, useTeamAction, useTeamData } from "../parts"

type Plan = { id: string; discordId: string; discordServerId: string; name: string; tier: string; status: string; stripeCustomerId: string | null; pricePerMonth: number; currentPeriodStart: string; currentPeriodEnd: string }
const STATUS: Record<string, Words> = {
  active: { en: "Running", de: "Läuft" },
  trialing: { en: "On trial", de: "Zum Ausprobieren" },
  pending: { en: "Not paid yet", de: "Noch nicht bezahlt" },
  past_due: { en: "Payment failed", de: "Zahlung fehlgeschlagen" },
  incomplete: { en: "Not completed", de: "Nicht abgeschlossen" },
  unpaid: { en: "Unpaid", de: "Unbezahlt" },
  paused: { en: "Paused", de: "Pausiert" },
  canceled: { en: "Ended", de: "Beendet" },
}
const TROUBLE = ["past_due", "incomplete", "unpaid", "pending"]

export function PlansTool({ mayChange }: { mayChange: boolean }) {
  const text = useText()
  const locale = useLocale()
  const { data, failed, reload } = useTeamData<{ subscriptions: Plan[] }>("/api/admin/subscriptions")
  const { run, busy } = useTeamAction()
  const [show, setShow] = useState<"active" | "trouble" | "all">("active")
  const [q, setQ] = useState("")
  const [open, setOpen] = useState<string | null>(null)
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" })
  const plans = useMemo(() => data?.subscriptions ?? [], [data])
  const running = plans.filter((plan) => plan.status === "active")
  const trouble = plans.filter((plan) => TROUBLE.includes(plan.status))
  const found = (show === "active" ? running : show === "trouble" ? trouble : plans).filter((plan) => [plan.name, plan.discordServerId, plan.discordId, plan.stripeCustomerId].some((value) => value?.toLowerCase().includes(q.trim().toLowerCase())))
  const change = async (plan: Plan, updates: Partial<Plan>) => {
    if (await run("/api/admin/subscriptions", "PATCH", { subscriptionId: plan.id, updates }, text({ en: "Saved", de: "Gespeichert" }))) await reload()
  }
  return (
    <>
      <AreaHeader area="plans" />
      <State data={data} failed={failed} onRetry={reload}>
        <Numbers
          items={[
            { label: text({ en: "Running plans", de: "Laufende Pläne" }), value: running.length },
            { label: text({ en: "Income a month", de: "Einnahmen im Monat" }), value: money.format(running.reduce((sum, plan) => sum + plan.pricePerMonth, 0)) },
          ]}
        />
        <div className="mb-3 mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
          <Choices label={text({ en: "Status", de: "Stand" })} value={show} onChange={setShow} options={[{ value: "active", label: text({ en: "Running", de: "Laufend" }) }, { value: "trouble", label: text({ en: "Needs a look", de: "Mit Problem" }), count: trouble.length }, { value: "all", label: text({ en: "All", de: "Alle" }) }]} />
          <SearchField label={text({ en: "Server or ID", de: "Server oder ID" })} value={q} onChange={setQ} />
        </div>
        {found.length === 0 && <Empty title={q ? text({ en: "Nothing found", de: "Nichts gefunden" }) : show === "trouble" ? text({ en: "All payments went through", de: "Alle Zahlungen haben geklappt" }) : text({ en: "No plan yet", de: "Noch kein Plan" })} mood={q ? "search" : "sleep"} />}
        <ul>
          {found.slice(0, 100).map((plan) => (
            <Line
              key={plan.id}
              title={plan.name || plan.discordServerId}
              side={
                <>
                  <a href={`/api/billing/invoice?subscriptionId=${encodeURIComponent(plan.id)}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-line">{text({ en: "Invoice", de: "Rechnung" })}</a>
                  {mayChange && <button type="button" aria-expanded={open === plan.id} onClick={() => setOpen(open === plan.id ? null : plan.id)} className="btn btn-sm btn-line">{text({ en: "Change", de: "Ändern" })}</button>}
                </>
              }
            >
              {MEMBERSHIP_TIERS[normalizeTierId(plan.tier)].name}, {money.format(plan.pricePerMonth)}, <span className={TROUBLE.includes(plan.status) ? "text-amber-300" : undefined}>{text(STATUS[plan.status] ?? { en: plan.status, de: plan.status })}</span>
              {", "}{text({ en: "until", de: "bis" })} {new Date(plan.currentPeriodEnd).toLocaleDateString(locale)}
              {open === plan.id && (
                <div className="mt-4 text-foreground">
                  <div className="flex flex-wrap gap-4">
                    <label className="grid gap-1.5">{text({ en: "Plan", de: "Plan" })}
                      <select disabled={busy} value={normalizeTierId(plan.tier)} onChange={(event) => void change(plan, { tier: event.target.value })} className="field w-auto">{Object.entries(MEMBERSHIP_TIERS).map(([id, tier]) => <option key={id} value={id}>{tier.name}</option>)}</select>
                    </label>
                    <label className="grid gap-1.5">{text({ en: "Status", de: "Stand" })}
                      <select disabled={busy} value={plan.status} onChange={(event) => void change(plan, { status: event.target.value })} className="field w-auto">{Object.entries(STATUS).map(([id, words]) => <option key={id} value={id}>{text(words)}</option>)}{!STATUS[plan.status] && <option value={plan.status}>{plan.status}</option>}</select>
                    </label>
                  </div>
                  <p className="mt-3 max-w-[60ch] text-foreground/65">{text({ en: "This changes only what the server may use here. Money and the contract itself are changed at Stripe.", de: "Das ändert nur, was der Server bei uns nutzen darf. Geld und Vertrag selbst ändert man bei Stripe." })}</p>
                  <p className="mt-1 text-foreground/50">{text({ en: "Server ", de: "Server " })}{plan.discordServerId}, {text({ en: "paid by ", de: "bezahlt von " })}{plan.discordId}{plan.stripeCustomerId && `, Stripe ${plan.stripeCustomerId}`}</p>
                </div>
              )}
            </Line>
          ))}
        </ul>
      </State>
    </>
  )
}
