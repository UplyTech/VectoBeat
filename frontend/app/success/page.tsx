"use client"

import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { LINKS } from "@/lib/site-links"
import { useLocale, useText } from "@/lib/ui-language"
import { T } from "@/components/site/t"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { Check, Download } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState, Suspense } from "react"
import { MEMBERSHIP_TIERS, isMembershipTier } from "@/lib/memberships"
import { apiClient } from "@/lib/api-client"
import { logError } from "@/lib/utils/error-handling"

interface CheckoutSummary {
  id: string
  status: string | null
  paymentStatus: string | null
  amountTotal: number | null
  currency: string | null
  customerEmail: string | null
  customerName: string | null
  subscriptionId: string | null
  nextBilling: string | null
  tierId: string | null
  billingCycle: string | null
  guildId: string | null
  guildName: string | null
}

const currencyFormatter = (currency: string, locale: string) =>
  new Intl.NumberFormat(locale, { style: "currency", currency: currency.toUpperCase() })

const maskSessionId = (value: string | null) => {
  if (!value) return "unknown"
  const trimmed = value.replace(/^cs_[^_]*_/i, "")
  const tail = trimmed.slice(-8)
  return `••••${tail}`
}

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
    return (
      <div>
        <Navigation />
        <main>
          <PageHeader
            object="record"
            title={text({ en: "Thank you. Really.", de: "Danke. Wirklich." })}
            intro={text({ en: "Your support pays for the servers the music runs on. Stripe sends you a confirmation by email.", de: "Deine Unterstützung bezahlt die Server, auf denen die Musik läuft. Stripe schickt dir eine Bestätigung per E-Mail." })}
            actions={
              <>
                <Link href="/" className="btn btn-flow">
                  {text({ en: "To the home page", de: "Zur Startseite" })}
                </Link>
                <SmartLink link={LINKS.discord} className="btn btn-line" />
              </>
            }
          />
        </main>
        <Footer />
      </div>
    )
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
        <section className="wrap grid gap-x-14 gap-y-12 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "New for you", de: "Neu für dich" })}</h2>
            <ul className="mt-6 space-y-3 text-lg">
              {planPerks.map((perk) => (
                <li key={perk} className="flex gap-3">
                  <Check size={22} className="mt-0.5 shrink-0 text-primary" />
                  <span>
                    <T>{perk}</T>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "Your order", de: "Deine Buchung" })}</h2>
            {loading && <p className="mt-4 text-foreground/60">{text({ en: "Asking Stripe …", de: "Stripe wird gefragt …" })}</p>}
            {error && (
              <p role="alert" className="mt-4 text-amber-300">
                <T>{error}</T>
              </p>
            )}
            <dl className="mt-6 border-t border-border">
              {facts.map((fact) => (
                <div key={fact.label} className="flex flex-wrap justify-between gap-x-6 border-b border-border py-3.5 text-lg">
                  <dt className="text-foreground/65">{fact.label}</dt>
                  <dd className="min-w-0 break-words font-semibold">
                    <T>{fact.value}</T>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-foreground/60">{text({ en: "You can cancel at any time under Plan and billing.", de: "Kündigen kannst du jederzeit unter Plan und Rechnung." })}</p>
            <p className="mt-2 text-foreground/60">{text({ en: "The contract confirmation with our terms and the withdrawal notice comes by email.", de: "Die Vertragsbestätigung mit unseren AGB und der Widerrufsbelehrung kommt per E-Mail." })}</p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
