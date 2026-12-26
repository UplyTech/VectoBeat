"use client"

import { T } from "@/components/site/t"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { correlationIdFromError } from "@/lib/error-utils"

type GlobalErrorProps = {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const correlationId = useMemo(() => correlationIdFromError(error), [error])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    console.error("[VectoBeat] Global UI failure", {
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

  const incidentQuery = correlationId || ""

  return (
    <html>
      <body className="min-h-screen text-foreground">
        <div className="flex min-h-screen items-center justify-center px-4 py-12">
          <div className="w-full max-w-xl border border-border/50 bg-card/80 px-6 py-8 shadow-2xl backdrop-blur rounded-lg">
            <div className="space-y-1 text-center">
              <p className="text-sm text-primary/70 font-medium"><T>Unexpected error</T></p>
              <h1 className="text-4xl font-extrabold sm:text-5xl"><T>We hit turbulence</T></h1>
              <p className="text-sm text-foreground/70">
                <T>Something went wrong while rendering the control panel. The incident below was logged so we can trace it.</T>
              </p>
            </div>

            <div className="rounded-lg border border-border/50 bg-card mt-6 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm text-foreground/60 font-medium"><T>Correlation ID</T></p>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="text-xs font-semibold text-primary hover:underline disabled:opacity-60"
                  disabled={copied}
                >
                  <T>{copied ? "Copied" : "Copy"}</T>
                </button>
              </div>
              <code className="block rounded bg-card px-3 py-2 text-sm text-primary break-all">{correlationId}</code>
              {error?.message && (
                <p className="text-xs text-foreground/60">
                  <T>{error.message.length > 160 ? `${error.message.slice(0, 160)}…` : error.message}</T>
                </p>
              )}
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => reset()}
                className="btn btn-flow w-full"
              >
                <T>Retry loading</T>
              </button>
              <Link
                href={{ pathname: "/support-desk", query: { incident: incidentQuery } }}
                className="btn btn-line w-full"
              >
                <T>Contact support</T>
              </Link>
            </div>

            <p className="mt-4 text-center text-xs text-foreground/60">
              <T>Need help fast? Send the correlation ID to{" "}</T>
              <a href="mailto:support@uplytech.de" className="font-semibold text-primary hover:underline">
                <T>support@uplytech.de</T>
              </a>
              .
            </p>
          </div>
        </div>
      </body>
    </html>
  )
}
