"use client"

import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { T } from "@/components/site/t"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState, Suspense } from "react"
import { apiClient } from "@/lib/api-client"

type CheckoutSummary = {
  id: string
  status: string | null
  paymentStatus: string | null
  amountTotal: number | null
  currency: string | null
  customerEmail: string | null
  customerName: string | null
  tierId: string | null
  billingCycle: string | null
}

const maskSessionId = (value: string | null) => {
  if (!value) return "unknown"
  const trimmed = value.replace(/^cs_[^_]*_/i, "")
  const tail = trimmed.slice(-8)
  return `••••${tail}`
}

export default function FailedPage() {
  return (
    <Suspense fallback={null}>
      <FailedContent />
    </Suspense>
  )
}

function FailedContent() {
  const text = useText()
  const searchParams = useSearchParams()
  const router = useRouter()
  const sessionId = searchParams?.get("session_id") ?? null
  const [statusMessage, setStatusMessage] = useState("We could not confirm your payment.")
  const [checkoutInfo, setCheckoutInfo] = useState<CheckoutSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!sessionId) {
      return
    }

    let cancelled = false

    apiClient<CheckoutSummary>(`/api/checkout?session_id=${sessionId}`, { credentials: "include" })
      .then((data: CheckoutSummary) => {
        if (cancelled) return
        setCheckoutInfo(data)
        setLoading(false)
        if (data.paymentStatus === "paid") {
          setStatusMessage("Payment already succeeded. Check your email or the Success page for confirmation.")
        } else if (data.status === "expired") {
          setStatusMessage("Checkout session expired before completion. No charges were made.")
        } else {
          setStatusMessage("Payment was not completed. Your card has not been charged.")
        }
      })
      .catch(() => {
        if (cancelled) return
        setStatusMessage("We could not load the checkout details. Please retry your purchase or contact support.")
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [sessionId])

  useEffect(() => {
    if (!sessionId) {
      router.replace("/pricing?checkout=required")
    }
  }, [sessionId, router])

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

  const tries = text({
    en: [
      ["Does the card work online in euros?", "Some banks switch that off by default. You turn it on in your banking app."],
      ["Is it still valid?", "Expired cards are the most common reason."],
      ["Was something debited anyway?", "Then do not pay again. Write to us with the reference below."],
    ],
    de: [
      ["Kann die Karte online in Euro zahlen?", "Manche Banken schalten das ab Werk aus. In der Banking-App lässt es sich einschalten."],
      ["Ist sie noch gültig?", "Abgelaufene Karten sind der häufigste Grund."],
      ["Wurde trotzdem etwas abgebucht?", "Dann zahl nicht noch einmal. Schreib uns mit der Referenz unten."],
    ],
  })

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          object="cassette"
          title={text({ en: "The payment did not go through.", de: "Die Zahlung hat nicht geklappt." })}
          intro={<T>{loading ? "Retrieving Stripe checkout details…" : statusMessage}</T>}
          actions={
            <>
              <Link href="/pricing" className="btn btn-lg btn-flow">
                {text({ en: "Try again", de: "Noch einmal versuchen" })}
              </Link>
              <SmartLink link={LINKS.support} className="btn btn-lg btn-line" />
            </>
          }
        />
        <section className="wrap">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "Check this first", de: "Prüf zuerst das" })}</h2>
          <dl className="mt-6 border-t border-border">
            {tries.map(([question, answer]) => (
              <div key={question} className="grid gap-x-10 gap-y-1 border-b border-border py-5 md:grid-cols-[400px_minmax(0,1fr)]">
                <dt className="text-xl font-semibold">{question}</dt>
                <dd className="text-lg text-foreground/70">{answer}</dd>
              </div>
            ))}
          </dl>
          {checkoutInfo && (
            <p className="mt-6 text-lg text-foreground/65">
              {text({ en: "Reference", de: "Referenz" })} <code className="break-all font-mono text-foreground">{maskSessionId(checkoutInfo.id)}</code>
            </p>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}
