"use client"

import { Numbers } from "@/components/admin/numbers"
import type { Words } from "@/lib/i18n/translate"
import { useLocale, useText } from "@/lib/ui-language"
import { TimeChart } from "../time-chart"
import { AreaHeader, Heading, Line, State, useTeamAction, useTeamData } from "../parts"
import { useState } from "react"

type Service = { label: string; key: string; url?: string | null; status: "online" | "offline" | "missing" }
type Runtime = { licence?: { public: boolean; reason: string; worry: string | null } | null; nodeVersion: string; uptimeSeconds: number | null; platform: string; arch: string }
/** What the last check of the licence has shown, see lib/license. */
const licenceWords = ({ public: open, reason, worry }: NonNullable<Runtime["licence"]>): Words => {
  if (open) return worry ? { en: "Valid. The licence server cannot be reached right now, VectoBeat keeps running without limits.", de: "Gültig. Der Lizenzserver ist gerade nicht erreichbar, VectoBeat läuft ohne Einschränkung weiter." } : { en: "Valid", de: "Gültig" }
  if (reason === "own_network") return { en: "Not needed in your own network", de: "Im eigenen Netz nicht nötig" }
  return { en: `Local mode, people from outside see nothing (${reason})`, de: `Lokaler Modus, von außen sieht niemand etwas (${reason})` }
}
type Snapshot = { recordedAt: string; uptimePercent: number | null; avgResponseMs: number | null; guildCount: number; activeListeners: number; shardsOnline: number; shardsTotal: number }
type Scan = { riskScore: number; npm: { ok: boolean; counts: Record<string, number> }; python: { ok: boolean; counts: Record<string, number> } }
const NAMES: Record<string, Words> = {
  DATABASE_URL: { en: "Database", de: "Datenbank" },
  REDIS_URL: { en: "Short-term memory (Redis)", de: "Kurzzeitspeicher (Redis)" },
  CACHE_URL: { en: "Stored search results", de: "Gespeicherte Suchergebnisse" },
  UPSTASH_REDIS_REST_URL: { en: "Rented Redis", de: "Gemietetes Redis" },
  UPSTASH_REDIS_WS_URL: { en: "Rented Redis, live connection", de: "Gemietetes Redis, Live-Verbindung" },
  BOT_STATUS_API_URL: { en: "Connection to the bot", de: "Verbindung zum Bot" },
  SERVER_SETTINGS_API_URL: { en: "Server settings", de: "Server-Einstellungen" },
  QUEUE_SYNC_ENDPOINT: { en: "Live queue", de: "Live-Warteschlange" },
  TELEMETRY_INGEST_URL: { en: "Usage numbers", de: "Nutzungszahlen" },
}
const count = (counts: Record<string, number>) => Object.values(counts).reduce((sum, value) => sum + (Number(value) || 0), 0)

export function SystemTool({ mayChange, version }: { mayChange: boolean; version: string }) {
  const text = useText()
  const locale = useLocale()
  const services = useTeamData<{ services: Service[] }>("/api/admin/connectivity")
  const runtime = useTeamData<Runtime>("/api/admin/runtime")
  const health = useTeamData<Snapshot[]>("/api/admin/metrics/health")
  const { run, busy } = useTeamAction()
  const [scan, setScan] = useState<Scan | null>(null)
  const last = health.data?.at(-1)
  const hours = Math.floor((runtime.data?.uptimeSeconds ?? 0) / 3600)
  return (
    <>
      <AreaHeader area="system" />
      <State data={health.data} failed={health.failed} onRetry={health.reload}>
        {last && (
          <Numbers
            items={[
              { label: text({ en: "Servers with the bot", de: "Server mit dem Bot" }), value: last.guildCount },
              { label: text({ en: "Listening right now", de: "Hören gerade zu" }), value: last.activeListeners },
              { label: text({ en: "Parts of the bot online", de: "Teile des Bots online" }), value: text({ en: `${last.shardsOnline} of ${last.shardsTotal}`, de: `${last.shardsOnline} von ${last.shardsTotal}` }) },
            ]}
          />
        )}
        <div className="mt-9 grid gap-x-12 gap-y-9 lg:grid-cols-2">
          <TimeChart title={text({ en: "Response time of the bot", de: "Antwortzeit des Bots" })} points={(health.data ?? []).map((row) => ({ at: row.recordedAt, value: row.avgResponseMs }))} show={(value) => `${Math.round(value).toLocaleString(locale)} ms`} top={200} />
          <TimeChart title={text({ en: "Time online", de: "Zeit online" })} points={(health.data ?? []).map((row) => ({ at: row.recordedAt, value: row.uptimePercent }))} show={(value) => `${value.toLocaleString(locale, { maximumFractionDigits: 2 })} %`} top={100} />
        </div>
      </State>
      <Heading>{text({ en: "Services", de: "Dienste" })}</Heading>
      <State data={services.data} failed={services.failed} onRetry={services.reload}>
        <ul>
          {services.data?.services.map((service) => (
            <Line key={service.key} title={text(NAMES[service.key] ?? { en: service.label, de: service.label })} side={<span className={service.status === "online" ? "text-emerald-400" : service.status === "offline" ? "text-amber-300" : "text-foreground/50"}>{service.status === "online" ? text({ en: "Answers", de: "Antwortet" }) : service.status === "offline" ? text({ en: "Does not answer", de: "Antwortet nicht" }) : text({ en: "Not in use", de: "Nicht in Gebrauch" })}</span>}>
              {service.url}
            </Line>
          ))}
        </ul>
      </State>
      <Heading>{text({ en: "Versions", de: "Versionen" })}</Heading>
      <State data={runtime.data} failed={runtime.failed} onRetry={runtime.reload}>
        <p>{text({ en: "Website", de: "Website" })} {version}, Node {runtime.data?.nodeVersion.replace("v", "")}, {hours < 48 ? text({ en: `running for ${hours} hours`, de: `läuft seit ${hours} Stunden` }) : text({ en: `running for ${Math.floor(hours / 24)} days`, de: `läuft seit ${Math.floor(hours / 24)} Tagen` })}</p>
      </State>
      {runtime.data?.licence && (
        <>
          <Heading>{text({ en: "Licence", de: "Lizenz" })}</Heading>
          <p className={runtime.data.licence.worry ? "text-amber-300" : undefined}>{text(licenceWords(runtime.data.licence))}</p>
        </>
      )}
      {mayChange && (
        <>
          <Heading>{text({ en: "Known gaps in the libraries", de: "Bekannte Lücken in den Bibliotheken" })}</Heading>
          {scan && (
            <ul className="mb-4 space-y-1">
              {([["npm", scan.npm], ["Python", scan.python]] as const).map(([name, result]) => <li key={name}>{name}: {!result.ok ? text({ en: "could not be checked here", de: "ließ sich hier nicht prüfen" }) : count(result.counts) === 0 ? text({ en: "nothing found", de: "nichts gefunden" }) : <span className="text-amber-300">{text({ en: `${count(result.counts)} found`, de: `${count(result.counts)} gefunden` })}</span>}</li>)}
            </ul>
          )}
          <button type="button" disabled={busy} onClick={() => void run<Scan>("/api/admin/security/scan", "POST", {}).then((result) => result && setScan(result))} className="btn btn-line disabled:opacity-50">{busy ? text({ en: "Checking …", de: "Wird geprüft …" }) : text({ en: "Check now", de: "Jetzt prüfen" })}</button>
        </>
      )}
    </>
  )
}
