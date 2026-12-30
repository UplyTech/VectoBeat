"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Search } from "lucide-react"
import { ViewHeader } from "@/components/panel/ui"
import { useUndo } from "@/components/panel/undo"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { ago } from "@/components/panel/when"
import type { Words } from "@/lib/i18n/translate"
import type { TeamArea } from "@/lib/team/roles"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { AREA_INFO } from "./areas"

const PROBLEMS: Record<string, Words> = {
  forbidden: { en: "Your role does not allow that.", de: "Das darf deine Rolle nicht." },
  unauthorized: { en: "You are signed out. Please sign in again.", de: "Du bist abgemeldet. Bitte melde dich neu an." },
  not_found: { en: "That is not there any more.", de: "Das gibt es nicht mehr." },
  no_database: { en: "The database does not answer at the moment.", de: "Die Datenbank antwortet gerade nicht." },
  log_unavailable: { en: "Nothing was changed, because the change could not be written into the log.", de: "Es wurde nichts geändert, weil sich die Änderung nicht ins Protokoll schreiben ließ." },
  mailbox_away: { en: "The mailbox does not answer, or it refuses the sign-in. Address, user and password are under Keys and settings.", de: "Das Postfach antwortet nicht oder lehnt die Anmeldung ab. Adresse, Benutzer und Passwort stehen unter Schlüssel und Werte." },
  not_in_team: { en: "This person cannot answer tickets.", de: "Diese Person kann keine Tickets beantworten." },
  test_over: { en: "The test phase is over.", de: "Die Testphase ist vorbei." },
  person_missing: { en: "This person has taken their sign-up back.", de: "Diese Person hat ihre Anmeldung zurückgenommen." },
  empty: { en: "There is nothing written yet.", de: "Da steht noch nichts." },
  not_set_up: { en: "This area is not set up yet.", de: "Dieser Bereich ist noch nicht eingerichtet." },
  service_away: { en: "The service does not answer at the moment. Please try again in a minute.", de: "Der Dienst antwortet gerade nicht. Versuch es bitte in einer Minute noch einmal." },
  service_refused: { en: "The service refuses the access key. It may have run out or miss a permission.", de: "Der Dienst lehnt den Zugangsschlüssel ab. Vielleicht ist er abgelaufen oder ihm fehlt ein Recht." },
  placeholders: { en: "What stands in curly brackets has to stay exactly as it is.", de: "Was in geschweiften Klammern steht, muss genau so bleiben." },
  too_long: { en: "That is too long for its place.", de: "Das ist zu lang für seinen Platz." },
  text_gone: { en: "This sentence does not exist any more. You can only decline the suggestion.", de: "Diesen Satz gibt es nicht mehr. Du kannst den Vorschlag nur ablehnen." },
  not_allowed_yet: { en: "Nobody has allowed a look at this server, or the time is over.", de: "Den Einblick in diesen Server hat niemand erlaubt, oder die Zeit ist um." },
  already_asked: { en: "Somebody has already asked. Now it is up to the owner of the server.", de: "Es hat schon jemand gefragt. Jetzt ist der Besitzer des Servers dran." },
  does_not_want: { en: "This server does not want to be asked for a look.", de: "Dieser Server möchte nicht nach einem Einblick gefragt werden." },
  unknown_person: { en: "This person cannot be chosen.", de: "Diese Person lässt sich nicht auswählen." },
  not_accepted: { en: "The service does not accept that. Please check what you wrote.", de: "Der Dienst nimmt das so nicht an. Bitte prüf deine Eingabe." },
  slug_taken: { en: "Another article already has this address.", de: "Diese Adresse hat schon ein anderer Artikel." },
  changed_meanwhile: { en: "Something has changed in the meantime. Please look at it again.", de: "In der Zwischenzeit hat sich etwas geändert. Bitte sieh es dir noch einmal an." },
}
const FALLBACK: Words = { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }

/** Turns the code of a route into a sentence. */
export const useProblem = () => {
  const text = useText()
  return useCallback((error: unknown) => text(PROBLEMS[error instanceof Error ? error.message : ""] ?? FALLBACK), [text])
}

/** Loads from a team route, again whenever the question changes. The last answer stays visible meanwhile. */
export function useTeamData<R>(path: string, query: Record<string, string | number | undefined> = {}) {
  const ask = usePanelRequest()
  const problem = useProblem()
  const [data, setData] = useState<R | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const latest = useRef(0)
  const key = JSON.stringify(query)
  const reload = useCallback(async () => {
    const mine = ++latest.current
    setBusy(true)
    try {
      const answer = await ask<R>(path, { data: JSON.parse(key) })
      if (mine !== latest.current) return
      setData(answer)
      setFailed(null)
    } catch (error) {
      if (mine === latest.current) setFailed(problem(error))
    } finally {
      if (mine === latest.current) setBusy(false)
    }
  }, [ask, path, key, problem])
  useEffect(() => void reload(), [reload])
  return { data, setData, failed, busy, reload }
}

/** Sends a change, says that it worked or why not. Returns the answer, or null when it failed. */
export function useTeamAction() {
  const ask = usePanelRequest()
  const problem = useProblem()
  const { say, complain } = useUndo()
  const [busy, setBusy] = useState(false)
  const run = useCallback(
    async <R,>(path: string, method: "POST" | "PATCH" | "DELETE", data: Record<string, unknown>, done?: string): Promise<R | null> => {
      setBusy(true)
      try {
        const answer = await ask<R>(path, { method, data })
        if (done) say(done)
        return answer
      } catch (error) {
        complain(problem(error))
        return null
      } finally {
        setBusy(false)
      }
    },
    [ask, complain, problem, say],
  )
  return { run, busy }
}

export function AreaHeader({ area, actions }: { area: TeamArea; actions?: ReactNode }) {
  const text = useText()
  return <ViewHeader title={text(AREA_INFO[area].label)} intro={text(AREA_INFO[area].intro)} actions={actions} />
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-5 inline-flex min-h-9 items-center gap-2 text-foreground/70 hover:text-primary">
      <ArrowLeft aria-hidden size={17} /> {children}
    </Link>
  )
}

/** The same for pages that open in their own place, without an address. */
export function BackLinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="mb-5 flex min-h-9 items-center gap-2 text-foreground/70 hover:text-primary">
      <ArrowLeft aria-hidden size={17} /> {children}
    </button>
  )
}

/** A few choices next to each other. The chosen one is underlined, not boxed. */
export function Choices<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: Array<{ value: V; label: string; count?: number }>; onChange: (_value: V) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-x-5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn("min-h-10 border-b-2 font-medium", option.value === value ? "border-primary text-foreground" : "border-transparent text-foreground/60 hover:text-foreground")}
        >
          {option.label}
          {option.count ? <span className="ml-1.5 tabular-nums text-foreground/60">{option.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** Searches when Enter is pressed or typing pauses. */
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (_value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => {
    if (draft === value) return
    const timer = window.setTimeout(() => onChange(draft), 350)
    return () => window.clearTimeout(timer)
  }, [draft, value, onChange])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onChange(draft)
  }
  return (
    <form role="search" onSubmit={submit} className="relative min-w-0 flex-1 basis-64">
      <Search aria-hidden size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/55" />
      <input type="search" aria-label={label} placeholder={label} value={draft} onChange={(event) => setDraft(event.target.value)} className="field pl-10" />
    </form>
  )
}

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

export function Pages({ page, pages, onChange }: { page: number; pages: number; onChange: (_page: number) => void }) {
  const text = useText()
  if (pages < 2) return null
  return (
    <nav aria-label={text({ en: "Pages", de: "Seiten" })} className="mt-6 flex items-center gap-4">
      <button type="button" disabled={page === 0} onClick={() => onChange(page - 1)} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Newer", de: "Neuere" })}</button>
      <span className="tabular-nums text-foreground/65">{text({ en: `${page + 1} of ${pages}`, de: `${page + 1} von ${pages}` })}</span>
      <button type="button" disabled={page + 1 >= pages} onClick={() => onChange(page + 1)} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Older", de: "Ältere" })}</button>
    </nav>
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
      <p className="mt-4 max-w-[64ch] text-foreground/60">{text({ en: "The owner enters these values on the server and restarts the website. How to get them is in docs/team.md.", de: "Der Besitzer trägt diese Werte auf dem Server ein und startet die Website neu. Wie man sie bekommt, steht in docs/team.md." })}</p>
    </section>
  )
}

export const fileSize = (bytes: number, locale: string) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024)).toLocaleString(locale)} KB` : `${(bytes / 1024 / 1024).toLocaleString(locale, { maximumFractionDigits: 1 })} MB`)

/** A button that asks once more in its own place before something happens that cannot be taken back. */
export function SureButton({ children, question, yes, onYes, disabled, className = "btn btn-sm btn-line" }: { children: ReactNode; question: string; yes: string; onYes: () => unknown; disabled?: boolean; className?: string }) {
  const text = useText()
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" disabled={disabled} onClick={() => setAsking(true)} className={cn(className, "disabled:opacity-50")}>{children}</button>
  return (
    <span role="group" aria-label={question} className="flex flex-wrap items-center gap-2.5">
      <span>{question}</span>
      <button type="button" autoFocus onClick={() => { setAsking(false); void onYes() }} className="btn btn-sm bg-red-600 text-white hover:bg-red-500">{yes}</button>
      <button type="button" onClick={() => setAsking(false)} className="btn btn-sm btn-line">{text({ en: "No", de: "Nein" })}</button>
    </span>
  )
}

/** A line of a list: what it is, something smaller below, and what can be done on the right. */
export function Line({ title, children, side }: { title: ReactNode; children?: ReactNode; side?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-border/70 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="break-words font-semibold">{title}</p>
        {children && <div className="mt-0.5 break-words text-foreground/65">{children}</div>}
      </div>
      {side && <div className="flex flex-wrap items-center gap-2.5">{side}</div>}
    </li>
  )
}

export const Heading = ({ children }: { children: ReactNode }) => <h2 className="mb-3 mt-10 font-sans text-xl font-semibold tracking-normal first:mt-0">{children}</h2>

export const Labelled = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="grid content-start gap-1.5">
    <span className="font-medium">{label}</span>
    {children}
    {hint && <span className="text-foreground/60">{hint}</span>}
  </label>
)
