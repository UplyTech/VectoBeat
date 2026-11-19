"use client"

import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { CANCELLATION_COPY, type CancellationLanguage } from "@/lib/contract-cancellation-copy"
import { SUPPORT_EMAIL } from "@/lib/legal/company"

type Receipt = {
  id: string
  reference: string
  receivedAt: string
  confirmationSent: boolean
  channel: "email" | "page_unknown_address" | "page_limit" | "page_failed"
  summary: Array<[string, string]>
}

/**
 * § 312k BGB: step 1 is the button "Verträge hier kündigen" (page title and
 * footer link), step 2 this confirmation page with the details of Abs. 3 and
 * the button "Jetzt kündigen", step 3 the receipt to save.
 */
export function ContractCancellationForm({ language }: { language: CancellationLanguage }) {
  const t = CANCELLATION_COPY[language]
  const [kind, setKind] = useState<"ordinary" | "extraordinary">("ordinary")
  const [endMode, setEndMode] = useState<"earliest" | "date">("earliest")
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<Receipt | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSending(true)
    setError(null)
    try {
      const response = await fetch("/api/contract-cancellation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          discordId: form.get("discordId"),
          contract: form.get("contract"),
          kind,
          reason: kind === "extraordinary" ? form.get("reason") : "",
          endAt: endMode === "date" ? form.get("endDate") : "earliest",
          language,
        }),
      })
      const data = (await response.json().catch(() => ({}))) as Partial<Receipt> & { error?: keyof typeof t.errors }
      if (!response.ok || !data.id) {
        const key = data.error && data.error in t.errors ? data.error : "generic"
        setError(key === "generic" ? `${t.errors.generic} ${SUPPORT_EMAIL}.` : t.errors[key])
        return
      }
      setReceipt(data as Receipt)
    } catch {
      setError(`${t.errors.generic} ${SUPPORT_EMAIL}.`)
    } finally {
      setSending(false)
    }
  }

  if (receipt) {
    return (
      <section aria-labelledby="cancellation-received" className="mx-auto max-w-2xl space-y-6" data-cancellation-receipt>
        <h1 id="cancellation-received" className="text-4xl font-bold">
          {t.receivedTitle}
        </h1>
        <dl className="divide-y divide-border rounded-xl border border-border bg-card/60">
          <div className="grid gap-1 px-5 py-3 sm:grid-cols-[14rem_1fr]">
            <dt className="text-sm text-foreground/60">{t.reference}</dt>
            <dd className="font-mono">{receipt.reference}</dd>
          </div>
          {receipt.summary.map(([label, value]) => (
            <div key={label} className="grid gap-1 px-5 py-3 sm:grid-cols-[14rem_1fr]">
              <dt className="text-sm text-foreground/60">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <p role="status">
          {receipt.channel === "email"
            ? t.save
            : receipt.channel === "page_failed"
              ? `${t.saveNoMail} ${SUPPORT_EMAIL}.`
              : `${t.savePageOnly} ${SUPPORT_EMAIL}.`}
        </p>
        <Button type="button" variant="outline" onClick={() => window.print()}>
          {t.print}
        </Button>
      </section>
    )
  }

  return (
    <section aria-labelledby="cancellation-title" className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-3">
        <h1 id="cancellation-title" className="text-4xl font-bold">
          {t.title}
        </h1>
        <p className="text-foreground/70">{t.lead}</p>
      </header>
      <form onSubmit={submit} className="space-y-6" noValidate>
        <fieldset className="space-y-2">
          <legend className="font-medium">{t.kind}</legend>
          {(["ordinary", "extraordinary"] as const).map((value) => (
            <label key={value} className="flex items-center gap-3">
              <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} />
              {t[value]}
            </label>
          ))}
        </fieldset>
        {kind === "extraordinary" ? (
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">{t.reason}</Label>
            <Textarea id="cancel-reason" name="reason" required maxLength={1000} rows={4} />
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="cancel-contract">{t.contract}</Label>
          <Input id="cancel-contract" name="contract" required maxLength={300} />
        </div>
        <fieldset className="space-y-2">
          <legend className="font-medium">{t.endAt}</legend>
          <label className="flex items-center gap-3">
            <input type="radio" name="endMode" checked={endMode === "earliest"} onChange={() => setEndMode("earliest")} />
            {t.earliest}
          </label>
          <label className="flex items-center gap-3">
            <input type="radio" name="endMode" checked={endMode === "date"} onChange={() => setEndMode("date")} />
            {t.date}
          </label>
          {endMode === "date" ? (
            <Input type="date" name="endDate" aria-label={t.date} required className="max-w-xs" />
          ) : null}
        </fieldset>
        <div className="space-y-2">
          <Label htmlFor="cancel-name">{t.name}</Label>
          <Input id="cancel-name" name="name" autoComplete="name" required maxLength={120} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cancel-discord">{t.discordId}</Label>
          <Input id="cancel-discord" name="discordId" maxLength={64} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cancel-email">{t.email}</Label>
          <Input id="cancel-email" name="email" type="email" autoComplete="email" required maxLength={254} />
        </div>
        {error ? (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" disabled={sending} data-cancel-submit>
          {sending ? t.sending : t.submit}
        </Button>
      </form>
    </section>
  )
}
