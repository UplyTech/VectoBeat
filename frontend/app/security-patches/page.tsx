"use client"

// This page is rendered client-side to allow lightweight parsing of the local changelog
// without blocking the initial response; data is fetched from an internal API route.

import { PageHeader } from "@/components/site/page-header"
import { T } from "@/components/site/t"
import { ShieldCheck } from "lucide-react"
import { SUPPORT_EMAIL } from "@/lib/legal/company"
import { useText } from "@/lib/ui-language"
import { useEffect, useState } from "react"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { apiClient } from "@/lib/api-client"

type PatchWave = {
  title: string
  date: string
  cves: string[]
  status: string
  cveSummaries?: Array<{ id: string; summary: string }>
}

type SecuritySummary = {
  patches: PatchWave[]
  totalCves: number
  latestDate: string | null
}

export default function SecurityPatchesPage() {
  const [data, setData] = useState<SecuritySummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchPatches = async () => {
      try {
        const payload = await apiClient<SecuritySummary>("/api/security/patches", { cache: "no-store" })
        setData(payload)
      } catch (error) {
        console.error("[VectoBeat] Failed to load security patches:", error)
      } finally {
        setLoading(false)
      }
    }
    void fetchPatches()
  }, [])

  const text = useText()
  const patches = data?.patches ?? []

  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          scene="locks" form="photo"
          title={text({ en: "Security updates", de: "Sicherheitsupdates" })}
          intro={text({ en: "Which weak spots we have closed, and when. Found one yourself? Write to us before you tell others.", de: "Welche Schwachstellen wir geschlossen haben und wann. Selbst eine gefunden? Schreib uns, bevor du es anderen erzählst." })}
          actions={
            <a href={`mailto:${SUPPORT_EMAIL}?subject=Security`} className="btn btn-flow">
              {text({ en: "Report a weakness", de: "Schwachstelle melden" })}
            </a>
          }
        />
        <div className="wrap">
          {data && (
            <p className="mb-8 text-lg text-foreground/70">
              {text({
                en: `${data.totalCves} known weaknesses closed in ${patches.length} updates.`,
                de: `${data.totalCves} bekannte Schwachstellen in ${patches.length} Updates geschlossen.`,
              })}
            </p>
          )}
          {loading && <p className="text-lg text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
          {!loading && patches.length === 0 && <p className="text-lg text-foreground/70">{text({ en: "No security updates on record.", de: "Es sind keine Sicherheitsupdates verzeichnet." })}</p>}
          {patches.map((wave, index) => (
            <article key={`${wave.title}-${index}`} className="grid gap-x-12 gap-y-5 mb-5 bg-card p-6 sm:p-9 lg:grid-cols-[240px_minmax(0,1fr)]">
              <div>
                <h2 className="wrap-break-word text-2xl font-extrabold">{wave.title}</h2>
                <p className="mt-2 text-foreground/60">{wave.date}</p>
                <p className="mt-2 flex items-center gap-2 font-medium text-emerald-400">
                  <ShieldCheck size={18} /> <T>{wave.status}</T>
                </p>
              </div>
              <ul className="space-y-4">
                {wave.cves.length === 0 && <li className="text-lg text-foreground/60">{text({ en: "General hardening, no single weakness.", de: "Allgemeine Härtung, keine einzelne Schwachstelle." })}</li>}
                {wave.cves.map((cve, i) => (
                  <li key={cve}>
                    <p className="font-mono text-[17px] font-semibold text-primary">{cve}</p>
                    <p className="mt-0.5 max-w-[72ch] text-lg text-foreground/75">
                      <T>{wave.cveSummaries?.[i]?.summary || "Security update summary unavailable."}</T>
                    </p>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}
