"use client"

import { PageHeader } from "@/components/site/page-header"
import { useLocale, useText } from "@/lib/ui-language"
import { T } from "@/components/site/t"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { Download } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState, Suspense } from "react"
import { MEMBERSHIP_TIERS, isMembershipTier } from "@/lib/memberships"
import { apiClient } from "@/lib/api-client"
import { logError } from "@/lib/utils/error-handling"
import { currencyFormatter, maskSessionId, type CheckoutSummary } from "./_parts/summary"
import { DonationThanks } from "./_parts/donation-thanks"
import { WhatNow } from "./_parts/what-now"

export default function SuccessPage() {
  return (
    <Suspense fallback={null}>
      <SuccessContent />
    </Suspense>
  )
}

function SuccessContent() {
  const locale = useLocale()
  const text = useText()
  const searchParams = useSearchParams()
  const router = useRouter()
  const sessionId = searchParams?.get("session_id") ?? null
  const isDonation = searchParams?.get("donation") === "1"
  const [summary, setSummary] = useState<CheckoutSummary | null>(null)
  const [loading, setLoading] = useState(!isDonation)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isDonation) return

    if (!sessionId) {
      router.replace("/pricing?checkout=required")
      return
    }

    let cancelled = false

    apiClient<CheckoutSummary>(`/api/checkout?session_id=${sessionId}`, { credentials: "include" })
      .then((data: CheckoutSummary) => {
        if (cancelled) return
        setSummary(data)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        logError("[VectoBeat] Failed to load checkout session:", err)
        setError("We could not confirm Stripe's response, but your payment may still be processing. Check your email for confirmation receipts.")
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [sessionId, router, isDonation])


  if (isDonation) {
    return <DonationThanks />
  }

  if (!sessionId) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navigation />
        <div className="flex-1 flex items-center justify-center px-4 py-20">
          <p className="text-foreground/70 text-sm"><T>Redirecting to pricing…</T></p>
        </div>
        <Footer />
      </div>
    )
  }

  const tierId = summary?.tierId ?? undefined
  const tierLabel = tierId && MEMBERSHIP_TIERS[tierId as keyof typeof MEMBERSHIP_TIERS]?.name
  const planPerks = isMembershipTier(tierId) ? MEMBERSHIP_TIERS[tierId].value : MEMBERSHIP_TIERS.pro.value
  const planName = tierLabel || tierId?.replace(/_/g, " ") || "Premium"
  const billingEmail = summary?.customerEmail || "support@uplytech.de"
  const amountCents = typeof summary?.amountTotal === "number" ? summary.amountTotal : 0
  const currency = (summary?.currency || "EUR").toUpperCase()
  const normalizedAmount = amountCents / 100
  const amountDisplay = currencyFormatter(currency, locale).format(normalizedAmount)
  const nextBilling =
    summary?.nextBilling && !Number.isNaN(Date.parse(summary.nextBilling))
      ? new Date(summary.nextBilling).toLocaleDateString(locale)
      : "30 days from now"
  const invoiceAvailable = summary?.paymentStatus === "paid"

  const invoiceLink = summary?.id ? `/api/billing/invoice?sessionId=${encodeURIComponent(summary.id)}` : null

  const facts = [
    { label: text({ en: "Server", de: "Server" }), value: summary?.guildName ?? "–" },
    { label: text({ en: "Amount", de: "Betrag" }), value: amountDisplay },
    { label: text({ en: "Next payment", de: "Nächste Zahlung" }), value: nextBilling },
    { label: text({ en: "Invoice goes to", de: "Rechnung geht an" }), value: billingEmail },
    { label: text({ en: "Reference", de: "Referenz" }), value: maskSessionId(summary?.id ?? null) },
  ]

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          object="badge"
          title={text({ en: `${planName} is on.`, de: `${planName} läuft.` })}
          intro={text({ en: "The payment has gone through. Everything new is already waiting in the Control Panel.", de: "Die Zahlung ist durch. Alles Neue wartet schon im Control Panel." })}
          actions={
            <>
              <Link href={summary?.guildId ? `/control-panel?guild=${encodeURIComponent(summary.guildId)}&view=start` : "/control-panel"} className="btn btn-lg btn-flow">
                {text({ en: "Open the Control Panel", de: "Control Panel öffnen" })}
              </Link>
              {invoiceAvailable && invoiceLink && (
                <a href={invoiceLink} className="btn btn-lg btn-line">
                  <Download size={19} /> {text({ en: "Invoice (PDF)", de: "Rechnung (PDF)" })}
                </a>
              )}
            </>
          }
        />
        <WhatNow planPerks={planPerks} loading={loading} error={error} facts={facts} />
      </main>
      <Footer />
    </div>
  )
}
