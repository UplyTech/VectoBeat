"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { PageHeader } from "@/components/site/page-header"
import { CANCELLATION_COPY, type CancellationLanguage } from "@/lib/contract-cancellation-copy"
import { SUPPORT_EMAIL } from "@/lib/legal/company"

type Receipt = { reference: string; receivedAt: string; summary: Array<[string, string]> }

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
  const receiptBox = useRef<HTMLElement>(null)

  // The receipt replaces the form: bring it into view and into the focus.
  useEffect(() => {
    if (!receipt) return
    window.scrollTo({ top: 0 })
    receiptBox.current?.focus({ preventScroll: true })
  }, [receipt])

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
      if (!response.ok || !data.reference) {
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
      <section ref={receiptBox} tabIndex={-1} aria-labelledby="cancellation-received" className="wrap pt-28 outline-none md:pt-36" data-cancellation-receipt>
        <div className="max-w-3xl space-y-6">
          <h1 id="cancellation-received" className="text-4xl font-extrabold sm:text-5xl">
            {t.receivedTitle}
          </h1>
          <p role="status" className="text-lg text-foreground/75">{t.save}</p>
          <dl className="panel divide-y divide-border bg-card">
            <div className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_1fr]">
              <dt className="text-foreground/65">{t.reference}</dt>
              <dd className="font-mono">{receipt.reference}</dd>
            </div>
            {receipt.summary.map(([label, value]) => (
              <div key={label} className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_1fr]">
                <dt className="text-foreground/65">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <button type="button" onClick={() => window.print()} className="btn btn-line">
            {t.print}
          </button>
        </div>
      </section>
    )
  }

  const choice = "flex cursor-pointer items-center gap-3 rounded-lg border border-border px-4 py-3 has-[:checked]:border-primary"
  const label = "grid content-start gap-1.5 font-medium"
  return (
    <>
      <PageHeader title={t.title} intro={t.lead} />
      <form onSubmit={submit} className="wrap" noValidate>
        <div className="grid max-w-3xl gap-6 rounded-xl border border-border bg-card p-6 sm:p-8">
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 font-medium">{t.kind}</legend>
            {(["ordinary", "extraordinary"] as const).map((value) => (
              <label key={value} className={choice}>
                <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="size-4 accent-primary" />
                {t[value]}
              </label>
            ))}
          </fieldset>
          {kind === "extraordinary" ? (
            <label className={label}>
              {t.reason}
              <textarea name="reason" required maxLength={1000} rows={4} className="field" />
            </label>
          ) : null}
          <label className={label}>
            {t.contract}
            <input name="contract" maxLength={300} className="field" />
          </label>
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 font-medium">{t.endAt}</legend>
            <label className={choice}>
              <input type="radio" name="endMode" checked={endMode === "earliest"} onChange={() => setEndMode("earliest")} className="size-4 accent-primary" />
              {t.earliest}
            </label>
            <label className={choice}>
              <input type="radio" name="endMode" checked={endMode === "date"} onChange={() => setEndMode("date")} className="size-4 accent-primary" />
              {t.date}
            </label>
            {endMode === "date" ? <input type="date" name="endDate" aria-label={t.date} required className="field max-w-xs" /> : null}
          </fieldset>
          <label className={label}>
            {t.name}
            <input name="name" autoComplete="name" maxLength={120} className="field" />
          </label>
          <label className={label}>
            {t.discordId}
            <input name="discordId" inputMode="numeric" pattern="\d{17,20}" maxLength={20} className="field" />
          </label>
          <label className={label}>
            {t.email}
            <input name="email" type="email" autoComplete="email" required maxLength={254} className="field" />
          </label>
          {error ? (
            <p role="alert" className="font-medium text-destructive">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={sending} data-cancel-submit className="btn btn-lg btn-flow justify-self-start">
            {sending ? t.sending : t.submit}
          </button>
        </div>
      </form>
    </>
  )
}
