"use client"

import Link from "next/link"
import { ChevronRight, CircleCheck } from "lucide-react"
import type { Words } from "@/lib/i18n/translate"
import type { LogEntry } from "@/lib/team/log"
import type { Today, WaitingKind } from "@/lib/team/today"
import { useText } from "@/lib/ui-language"
import { ACTION_WORDS } from "./action-words"
import { NumbersOfToday } from "./numbers"
import { Ago, AreaHeader, Heading, State, useTeamData } from "./parts"

export const TASKS: Record<WaitingKind, { href: string; one: Words; many: (_count: number) => Words }> = {
  tickets: { href: "/control-panel/admin/tickets", one: { en: "1 ticket waits for an answer", de: "1 Ticket wartet auf Antwort" }, many: (n) => ({ en: `${n} tickets wait for an answer`, de: `${n} Tickets warten auf Antwort` }) },
  mails: { href: "/control-panel/admin/mail", one: { en: "1 new mail", de: "1 neue Mail" }, many: (n) => ({ en: `${n} new mails`, de: `${n} neue Mails` }) },
  errors: { href: "/control-panel/admin/errors", one: { en: "1 new error since yesterday", de: "1 neuer Fehler seit gestern" }, many: (n) => ({ en: `${n} new errors since yesterday`, de: `${n} neue Fehler seit gestern` }) },
  pulls: { href: "/control-panel/admin/github?show=pulls", one: { en: "1 change to the code waits to be checked", de: "1 Änderung am Code wartet auf Prüfung" }, many: (n) => ({ en: `${n} changes to the code wait to be checked`, de: `${n} Änderungen am Code warten auf Prüfung` }) },
  posts: { href: "/community/moderation", one: { en: "1 post was reported or held back", de: "1 Beitrag wurde gemeldet oder zurückgehalten" }, many: (n) => ({ en: `${n} posts were reported or held back`, de: `${n} Beiträge wurden gemeldet oder zurückgehalten` }) },
  reviews: { href: "/community/moderation", one: { en: "1 review wants to be published", de: "1 Bewertung möchte veröffentlicht werden" }, many: (n) => ({ en: `${n} reviews want to be published`, de: `${n} Bewertungen möchten veröffentlicht werden` }) },
  translations: { href: "/control-panel/admin/translations", one: { en: "1 translation to check", de: "1 Übersetzung zu prüfen" }, many: (n) => ({ en: `${n} translations to check`, de: `${n} Übersetzungen zu prüfen` }) },
  appeals: { href: "/control-panel/admin/appeals", one: { en: "1 person objects to a ban", de: "1 Person wehrt sich gegen eine Sperre" }, many: (n) => ({ en: `${n} people object to a ban`, de: `${n} Personen wehren sich gegen eine Sperre` }) },
  alwayson: { href: "/control-panel/admin/people/always-on", one: { en: "1 server asks for the bot around the clock", de: "1 Server möchte den Bot rund um die Uhr" }, many: (n) => ({ en: `${n} servers ask for the bot around the clock`, de: `${n} Server möchten den Bot rund um die Uhr` }) },
  payments: { href: "/control-panel/admin/plans", one: { en: "1 payment has failed", de: "1 Zahlung ist fehlgeschlagen" }, many: (n) => ({ en: `${n} payments have failed`, de: `${n} Zahlungen sind fehlgeschlagen` }) },
}
export const taskWords = (kind: WaitingKind, count: number) => (count === 1 ? TASKS[kind].one : TASKS[kind].many(count))
const NAMES: Record<WaitingKind, Words> = {
  tickets: { en: "tickets", de: "Tickets" },
  mails: { en: "mails", de: "Mails" },
  errors: { en: "errors", de: "Fehler" },
  pulls: { en: "GitHub", de: "GitHub" },
  posts: { en: "reported posts", de: "gemeldete Beiträge" },
  reviews: { en: "reviews", de: "Bewertungen" },
  translations: { en: "translations", de: "Übersetzungen" },
  appeals: { en: "objections", de: "Einsprüche" },
  alwayson: { en: "requests for around the clock", de: "Anfragen für rund um die Uhr" },
  payments: { en: "payments", de: "Zahlungen" },
}

export function TodayPage({ mayLog }: { mayLog: boolean }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<Today>("/api/team/today")
  return (
    <>
      <AreaHeader area="today" />
      <State data={data} failed={failed} onRetry={reload}>
        {data && (
          <>
            {data.unknown.length > 0 && (
              <p role="alert" className="mb-4 text-amber-300">
                {text({ en: "Could not be checked: ", de: "Ließ sich nicht prüfen: " })}{data.unknown.map((kind) => text(NAMES[kind])).join(", ")}
              </p>
            )}
            {data.waiting.length === 0 && data.unknown.length === 0 && (
              <p className="flex items-center gap-3 text-xl font-semibold">
                <CircleCheck aria-hidden size={24} className="text-emerald-400" /> {text({ en: "Nothing. Everybody has an answer.", de: "Nichts. Alle haben eine Antwort." })}
              </p>
            )}
            <ul className="max-w-3xl">
              {data.waiting.map(({ kind, count }) => (
                <li key={kind} className="border-b border-border/70 last:border-0">
                  <Link href={TASKS[kind].href} className="group flex min-h-16 items-center justify-between gap-4 text-xl font-semibold hover:text-primary">
                    {text(taskWords(kind, count))} <ChevronRight aria-hidden size={22} className="shrink-0 text-foreground/50 group-hover:text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </State>
      <NumbersOfToday />
      {mayLog && <LastActions />}
    </>
  )
}

function LastActions() {
  const text = useText()
  const { data } = useTeamData<{ entries: LogEntry[] }>("/api/team/log")
  if (!data?.entries.length) return null
  return (
    <>
      <Heading>{text({ en: "What the team did last", de: "Was das Team zuletzt gemacht hat" })}</Heading>
      <ul className="space-y-2">
        {data.entries.slice(0, 6).map((entry) => (
          <li key={entry.id} className="text-foreground/75">
            <span className="font-semibold text-foreground">{entry.who}</span> {text(ACTION_WORDS[entry.action] ?? { en: entry.action, de: entry.action })}, <Ago at={entry.at} className="text-foreground/60" />
          </li>
        ))}
      </ul>
      <Link href="/control-panel/admin/logs" className="mt-4 inline-block text-primary underline underline-offset-4">{text({ en: "Whole log", de: "Ganzes Protokoll" })}</Link>
    </>
  )
}
