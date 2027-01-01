"use client"

/** One entry of the log. */
import { ChevronDown } from "lucide-react"
import { eventWords, type LogEvent } from "../security-log"
import { settingName, settingValue } from "../setting-words"
import { useLocale, useText, useTr } from "@/lib/ui-language"

type Speech = { text: ReturnType<typeof useText>; tr: ReturnType<typeof useTr>; locale: string }

/** What is known about an entry, without what is empty. */
const factsOf = (line: LogEvent, { text, tr, locale }: Speech): Array<[string, string]> => {
  const data = line.metadata ?? {}
  const facts: Array<[string, unknown]> =
    line.action === "settings_changed" && Array.isArray(data.changes)
      ? (data.changes as Array<{ key: string; from?: unknown; to?: unknown }>).filter((change) => "to" in change).map((change): [string, unknown] => [settingName(change.key, tr), text({ en: `${settingValue(change.key, change.from, text, tr)}, now ${settingValue(change.key, change.to, text, tr)}`, de: `vorher ${settingValue(change.key, change.from, text, tr)}, jetzt ${settingValue(change.key, change.to, text, tr)}` })])
      : [
          [text({ en: "Where from", de: "Von wo" }), data.place],
          [text({ en: "IP address", de: "IP-Adresse" }), data.ip],
          [text({ en: "Device", de: "Gerät" }), data.device],
          [text({ en: "Called", de: "Aufgerufen" }), data.address],
          [text({ en: "Expires", de: "Läuft ab" }), data.expiresAt && new Date(data.expiresAt).toLocaleString(locale)],
          [text({ en: "Command", de: "Befehl" }), data.command && `/${data.command}`],
          [text({ en: "Songs left", de: "Lieder übrig" }), data.remaining],
        ]
  return facts.filter(([, value]) => value !== undefined && value !== null && value !== "").map(([name, value]) => [name, String(value)])
}

/** One entry, with its facts to unfold. */
export function LogLine({ line }: { line: LogEvent & { times: number } }) {
  const text = useText()
  const tr = useTr()
  const locale = useLocale()
  const facts = factsOf(line, { text, tr, locale })
  const head = (
    <>
      <span className="min-w-0 flex-1 basis-56">
        {line.actor && <span className="font-semibold">{line.actor}: </span>}
        {eventWords(line, text, tr)}
        {line.times > 1 && <span className="text-foreground/60"> ({text({ en: `${line.times} times`, de: `${line.times}-mal` })})</span>}
      </span>
      <time dateTime={line.createdAt} className="shrink-0 tabular-nums text-foreground/60">
        {new Date(line.createdAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
      </time>
    </>
  )
  if (!facts.length) return <li className="flex items-baseline gap-4 border-b border-border/70 py-3 pr-7">{head}</li>
  return (
    <li className="border-b border-border/70">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-baseline gap-4 py-3 hover:text-primary [&::-webkit-details-marker]:hidden">
          {head}
          <ChevronDown aria-hidden size={16} className="-ml-2 shrink-0 self-center text-foreground/50 transition-transform group-open:rotate-180" />
        </summary>
        <dl className="grid gap-x-6 gap-y-1 pb-4 text-base sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)]">
          {facts.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-foreground/60">{name}</dt>
              <dd className="mb-1 break-words sm:mb-0">{value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </li>
  )
}
