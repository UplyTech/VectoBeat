"use client"

import { useEffect, useMemo, useState } from "react"
import { correlationIdFromError } from "@/lib/error-utils"
import { useText } from "@/lib/ui-language"

/** Number under which support finds the error. It is also in the console. */
export function useErrorNumber(error: Error & { digest?: string }, where: string) {
  const id = useMemo(() => correlationIdFromError(error), [error])
  useEffect(() => {
    console.error(`[VectoBeat] ${where}`, { correlationId: id, name: error?.name, message: error?.message, stack: error?.stack })
  }, [id, error, where])
  return id
}

export function ErrorNumber({ id }: { id: string }) {
  const text = useText()
  const [copied, setCopied] = useState(false)
  const copy = () =>
    navigator.clipboard?.writeText(id).then(
      () => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2500)
      },
      () => undefined,
    )
  return (
    <p className="flex flex-wrap items-center gap-3 text-base text-foreground/60">
      {text({ en: "Error number", de: "Fehlernummer" })}
      <code className="break-all rounded-md bg-card px-2.5 py-1 font-mono text-foreground">{id}</code>
      <button type="button" onClick={() => void copy()} className="min-h-11 font-medium text-primary underline underline-offset-4">
        {copied ? text({ en: "Copied", de: "Kopiert" }) : text({ en: "Copy", de: "Kopieren" })}
      </button>
    </p>
  )
}
