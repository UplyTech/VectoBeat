"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Prop3D } from "@/components/site/prop-3d"
import { useText } from "@/lib/ui-language"
import { correlationIdFromError } from "@/lib/error-utils"

type ErrorPageProps = {
  error: Error & { digest?: string }
  reset: () => void
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const correlationId = useMemo(() => correlationIdFromError(error), [error])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    console.error("[VectoBeat] Section error", {
      correlationId,
      name: error?.name,
      message: error?.message,
      stack: error?.stack,
    })
  }, [correlationId, error])

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText?.(correlationId)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  const text = useText()

  return (
    <main className="wrap flex min-h-[80dvh] flex-col justify-center py-24">
      <Prop3D name="cassette" className="w-44" />
      <h1 className="mt-4 max-w-[16ch] text-4xl font-extrabold sm:text-6xl">{text({ en: "The tape got tangled.", de: "Bandsalat." })}</h1>
      <p className="mt-5 max-w-[56ch] text-lg text-foreground/75">
        {text({ en: "This page could not be loaded. That is our fault. Try again; if it stays like this, send us the number below.", de: "Diese Seite ließ sich nicht laden. Das liegt an uns. Versuch es noch einmal. Bleibt es dabei, schick uns die Nummer hier unten." })}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={() => reset()} className="btn btn-lg btn-flow">
          {text({ en: "Try again", de: "Noch einmal versuchen" })}
        </button>
        <Link href={{ pathname: "/support-desk", query: { incident: correlationId || "" } }} className="btn btn-lg btn-line">
          {text({ en: "Write to support", de: "Support schreiben" })}
        </Link>
      </div>
      <p className="mt-8 flex flex-wrap items-center gap-3 text-foreground/60">
        {text({ en: "Error number", de: "Fehlernummer" })}
        <code className="break-all rounded-md bg-card px-2.5 py-1 font-mono text-foreground">{correlationId}</code>
        <button type="button" onClick={() => void handleCopy()} className="font-medium text-primary underline underline-offset-4">
          {copied ? text({ en: "Copied", de: "Kopiert" }) : text({ en: "Copy", de: "Kopieren" })}
        </button>
      </p>
    </main>
  )
}
