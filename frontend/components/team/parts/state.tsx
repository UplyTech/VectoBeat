"use client"

/** Loading, empty and not set up. */
import type { ReactNode } from "react"
import Link from "next/link"
import { ago } from "@/components/panel/when"
import type { Words } from "@/lib/i18n/translate"
import { useLocale, useText } from "@/lib/ui-language"

export function Ago({ at, className }: { at: string; className?: string }) {
  const locale = useLocale()
  return (
    <time dateTime={at} title={new Date(at).toLocaleString(locale, { dateStyle: "long", timeStyle: "short" })} className={className}>
      {ago(at, locale)}
    </time>
  )
}

/** Loading, trouble or content. */
export function State({ data, failed, onRetry, children }: { data: unknown; failed: string | null; onRetry: () => void; children: ReactNode }) {
  const text = useText()
  return (
    <>
      {failed && (
        <p role="alert" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-amber-300">
          {failed}
          <button type="button" onClick={onRetry} className="btn btn-sm btn-line">{text({ en: "Try again", de: "Noch einmal" })}</button>
        </p>
      )}
      {data ? children : !failed && <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
    </>
  )
}

/** What the owner has to enter before an area works. Names only, so nobody mistakes it for a fault. */
export function SetupHint({ names, children }: { names: Array<{ name: string; what: Words }>; children: ReactNode }) {
  const text = useText()
  if (!names.length) return null
  return (
    <section className="mb-7 border-l-2 border-primary pl-5">
      <h2 className="font-sans text-lg font-semibold tracking-normal">{text({ en: "Not set up yet", de: "Noch nicht eingerichtet" })}</h2>
      <p className="mt-1 max-w-[64ch] text-foreground/75">{children}</p>
      <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_minmax(0,1fr)]">
        {names.map(({ name, what }) => (
          <div key={name} className="contents">
            <dt><code className="break-all font-mono text-base">{name}</code></dt>
            <dd className="mb-2 text-foreground/70 sm:mb-0">{text(what)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 max-w-[64ch] text-foreground/60">{text({ en: "Owner and operations enter these values under Settings. How to get them is in docs/team.md.", de: "Besitzer und Betrieb tragen diese Werte unter Einstellungen ein. Wie man sie bekommt, steht in docs/team.md." })}</p>
      <Link href="/control-panel/admin/settings" className="btn btn-sm btn-line mt-3">{text({ en: "To the settings", de: "Zu den Einstellungen" })}</Link>
    </section>
  )
}

export const fileSize = (bytes: number, locale: string) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024)).toLocaleString(locale)} KB` : `${(bytes / 1024 / 1024).toLocaleString(locale, { maximumFractionDigits: 1 })} MB`)
