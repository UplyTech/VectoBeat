"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Eye, LayoutDashboard, MessageSquareText, Settings } from "lucide-react"
import { useCommunity } from "@/components/community/use-community"
import { PanelShell } from "@/components/panel/shell"
import { Block, Empty, ViewHeader } from "@/components/panel/ui"
import { nextStep } from "@/lib/community/translator-rules"
import type { Reward } from "@/lib/community/translators"
import { isUiLanguage } from "@/lib/i18n/languages"
import { ONLINE_FROM } from "@/lib/i18n/share"
import type { Words } from "@/lib/i18n/translate"
import type { Area, OwnSuggestion, Progress } from "@/lib/translations"
import { useLocale, useSetUiLanguage, useText } from "@/lib/ui-language"
import { AREA_ORDER, AREA_WORDS, percentOf } from "./area-words"
import { Desk, NameSwitch } from "./desk"

type View = "overview" | "mine" | Area
type Server = { id: string; name: string }

/** The own area of translators: every open text of their languages by part, their suggestions, and what they get for it. */
export function Workspace({ languages, start, reward, named: startNamed, servers, person }: { languages: Progress[]; start: string | null; reward: Reward; named: boolean; servers: Server[]; person: { name: string; avatarUrl: string | null } }) {
  const text = useText()
  const router = useRouter()
  const [code, setCode] = useState<string>(languages.find((entry) => entry.code === start)?.code ?? languages[0].code)
  const [view, setView] = useState<View>("overview")
  const [named, setNamed] = useState(startNamed)
  const language = languages.find((entry) => entry.code === code) ?? languages[0]
  const choose = (next: string) => {
    setCode(next)
    window.history.replaceState(null, "", `?language=${next}`)
  }
  const open = (next: string) => {
    setView(next as View)
    // The numbers have changed while suggestions were sent.
    if (next === "overview") router.refresh()
    window.scrollTo({ top: 0 })
  }
  const area = AREA_ORDER.find((id) => id === view)

  return (
    <PanelShell
      place={text({ en: "Translating", de: "Übersetzen" })}
      contentId="translate-content"
      groups={[
        { label: text({ en: "Translate", de: "Übersetzen" }), items: [{ id: "overview", label: text({ en: "Overview", de: "Übersicht" }), Icon: LayoutDashboard }, { id: "mine", label: text({ en: "Your suggestions", de: "Deine Vorschläge" }), Icon: MessageSquareText }] },
        { label: text({ en: "Texts", de: "Texte" }), items: AREA_ORDER.map((id) => ({ id, label: text(AREA_WORDS[id].label), Icon: AREA_WORDS[id].Icon })) },
      ]}
      active={view}
      onSelect={open}
      user={person}
      links={[{ href: "/account", label: text({ en: "Account", de: "Konto" }), Icon: Settings }]}
      top={(collapsed) => (
        <Link href="/control-panel" title={text({ en: "Back to your servers", de: "Zurück zu deinen Servern" })} className="flex min-h-14 items-center gap-3 rounded-xl bg-foreground/6 px-3.5 hover:bg-foreground/10">
          <ArrowLeft aria-hidden size={18} className="shrink-0 text-foreground/65" />
          <span className={collapsed ? "sr-only" : "truncate font-semibold"}>{text({ en: "Your servers", de: "Deine Server" })}</span>
        </Link>
      )}
    >
      {languages.length > 1 && (
        <label className="mb-6 flex flex-wrap items-center gap-3 font-medium">
          {text({ en: "Language", de: "Sprache" })}
          <select value={language.code} onChange={(event) => choose(event.target.value)} className="field w-auto">{languages.map((entry) => <option key={entry.code} value={entry.code} lang={entry.code}>{entry.name}</option>)}</select>
        </label>
      )}
      {view === "overview" && <Overview language={language} reward={reward} servers={servers} named={named} onNamed={setNamed} onOpen={open} />}
      {view === "mine" && <Mine key={language.code} language={language} />}
      {area && (
        <>
          <ViewHeader title={text(AREA_WORDS[area].label)} intro={text(AREA_WORDS[area].intro)} />
          <Block><Desk key={`${language.code} ${area}`} language={{ ...language, ...language.areas[area] }} area={area} named={named} /></Block>
        </>
      )}
    </PanelShell>
  )
}

function Overview({ language, reward, servers, named, onNamed, onOpen }: { language: Progress; reward: Reward; servers: Server[]; named: boolean; onNamed: (_named: boolean) => void; onOpen: (_view: string) => void }) {
  const text = useText()
  const locale = useLocale()
  const setUiLanguage = useSetUiLanguage()
  const goal = Math.ceil(language.total * ONLINE_FROM)
  const number = (value: number) => value.toLocaleString(locale)
  const preview = () => {
    if (isUiLanguage(language.code)) setUiLanguage(language.code)
  }
  return (
    <>
      <ViewHeader
        title={language.name}
        intro={
          language.online
            ? text({ en: "This language is online. Everybody can choose it, and what you improve is visible as soon as we have checked it.", de: "Diese Sprache ist online. Jeder kann sie auswählen, und was du verbesserst, ist zu sehen, sobald wir es geprüft haben." })
            : text({ en: `Still ${number(Math.max(0, goal - language.done))} checked texts until everybody can choose this language.`, de: `Noch ${number(Math.max(0, goal - language.done))} geprüfte Texte, dann kann jeder diese Sprache auswählen.` })
        }
      />
      <div className="space-y-5">
        <Block title={text({ en: "How far it is", de: "Wie weit sie ist" })} note={text({ en: "Only what our team has checked counts here.", de: "Hier zählt nur, was unser Team geprüft hat." })}>
          <ul>
            {AREA_ORDER.map((id) => {
              const { Icon, label } = AREA_WORDS[id]
              const count = language.areas[id]
              return (
                <li key={id} className="border-t border-border/70 first:border-t-0">
                  <button type="button" onClick={() => onOpen(id)} className="group grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 py-3 text-left sm:grid-cols-[12rem_minmax(0,1fr)_9rem]">
                    <span className="flex items-center gap-3 font-semibold group-hover:text-primary"><Icon aria-hidden size={19} className="shrink-0 text-foreground/60" />{text(label)}</span>
                    <span aria-hidden className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-foreground/12 sm:col-span-1 sm:row-start-auto"><span className="block h-full rounded-full bg-primary" style={{ width: `${percentOf(count)}%` }} /></span>
                    <span className="text-right tabular-nums text-foreground/70">{text({ en: `${number(count.done)} of ${number(count.total)}`, de: `${number(count.done)} von ${number(count.total)}` })}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Block>
        {!language.online && (
          <Block title={text({ en: "See it before the others", de: "Sieh sie vor allen anderen" })}>
            <p className="max-w-[60ch] text-foreground/75">{text({ en: "Switches the whole website to this language, only for you. What is missing stands there in English. The language menu brings you back.", de: "Stellt die ganze Website auf diese Sprache um, nur für dich. Was fehlt, steht auf Englisch da. Über die Sprachauswahl kommst du zurück." })}</p>
            <button type="button" onClick={preview} className="btn btn-line mt-4"><Eye aria-hidden size={18} /> {text({ en: `Website in ${language.name}`, de: `Website auf ${language.name}` })}</button>
          </Block>
        )}
        <Rewards reward={reward} servers={servers} />
        <Block title={text({ en: "Your name", de: "Dein Name" })}><NameSwitch key={String(named)} start={named} onChange={onNamed} /></Block>
      </div>
    </>
  )
}

function Rewards({ reward, servers }: { reward: Reward; servers: Server[] }) {
  const text = useText()
  const locale = useLocale()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const step = nextStep(reward.texts)
  const take = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const guildId = new FormData(event.currentTarget).get("guildId")
    setBusy(true)
    setNote(null)
    try {
      const { until } = await ask<{ until: string }>("/api/community/servers", { method: "POST", data: { step: "translator-days", guildId } })
      const date = new Date(until).toLocaleDateString(locale, { dateStyle: "long" })
      setNote({ good: true, words: text({ en: `Your server has Pro until ${date}. It ends by itself.`, de: `Dein Server hat Pro bis zum ${date}. Es endet von selbst.` }) })
      router.refresh()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }
  return (
    <Block title={text({ en: "Our thank-you", de: "Unser Dankeschön" })}>
      <p className="max-w-[62ch]">
        {reward.texts === 1 ? text({ en: "One of your texts is in use.", de: "Ein Text von dir ist im Einsatz." }) : text({ en: `${reward.texts.toLocaleString(locale)} of your texts are in use.`, de: `${reward.texts.toLocaleString(locale)} Texte von dir sind im Einsatz.` })}{" "}
        {step ? text({ en: `From ${step.texts.toLocaleString(locale)} on there are ${step.days} days of Pro for your server.`, de: `Ab ${step.texts.toLocaleString(locale)} gibt es ${step.days} Tage Pro für deinen Server.` }) : text({ en: "You have reached every step. Thank you.", de: "Du hast jede Stufe erreicht. Danke dir." })}{" "}
        <Link href="/achievements" className="text-primary underline underline-offset-4">{text({ en: "Your badge", de: "Dein Abzeichen" })}</Link>
      </p>
      {reward.days > 0 && servers.length > 0 && (
        <form onSubmit={take} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 flex-1 basis-56 gap-1.5 font-medium">
            {text({ en: `${reward.days} days of Pro are ready. For which server?`, de: `${reward.days} Tage Pro liegen bereit. Für welchen Server?` })}
            <select name="guildId" className="field">{servers.map((server) => <option key={server.id} value={server.id}>{server.name}</option>)}</select>
          </label>
          <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-50">{text({ en: "Take them", de: "Einlösen" })}</button>
        </form>
      )}
      {reward.days > 0 && !servers.length && <p className="mt-3 max-w-[60ch] text-foreground/70">{text({ en: `${reward.days} days of Pro are ready for you, for a server that you run.`, de: `${reward.days} Tage Pro liegen für dich bereit, für einen Server, den du leitest.` })}</p>}
      {note && <p role="status" className={note.good ? "mt-3 text-foreground/80" : "mt-3 text-amber-300"}>{note.words}</p>}
    </Block>
  )
}

const STATES: Record<OwnSuggestion["status"], Words> = {
  waiting: { en: "waits for us", de: "wartet auf uns" },
  accepted: { en: "in use", de: "im Einsatz" },
  replaced: { en: "accepted, by now somebody has improved it", de: "angenommen, inzwischen hat es jemand verbessert" },
  declined: { en: "declined", de: "abgelehnt" },
}

/** Everything the person has suggested in this language, with the answer of the team. */
function Mine({ language }: { language: Progress }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [state, setState] = useState("")
  const [page, setPage] = useState(0)
  const [list, setList] = useState<{ suggestions: OwnSuggestion[]; page: number; pages: number } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const load = useCallback(async () => {
    try {
      setList(await ask("/api/translate", { data: { mine: "1", language: language.code, state, page } }))
      setFailed(null)
    } catch (error) {
      setFailed(problem(error))
    }
  }, [ask, problem, language.code, state, page])
  useEffect(() => void load(), [load])
  const withdraw = async (id: string) => {
    try {
      await ask("/api/translate", { method: "DELETE", data: { id } })
      await load()
    } catch (error) {
      setFailed(problem(error))
    }
  }
  return (
    <>
      <ViewHeader title={text({ en: "Your suggestions", de: "Deine Vorschläge" })} intro={text({ en: "What became of them, the latest first.", de: "Was daraus geworden ist, das Neueste zuerst." })} />
      <select aria-label={text({ en: "Status", de: "Stand" })} value={state} onChange={(event) => { setState(event.target.value); setPage(0) }} className="field mb-4 w-auto">
        <option value="">{text({ en: "All", de: "Alle" })}</option>
        <option value="waiting">{text({ en: "Waiting for us", de: "Warten auf uns" })}</option>
        <option value="accepted">{text({ en: "Accepted", de: "Angenommen" })}</option>
        <option value="declined">{text({ en: "Declined", de: "Abgelehnt" })}</option>
      </select>
      {failed && <p role="alert" className="mb-4 text-amber-300">{failed}</p>}
      {!list && !failed && <p role="status" className="text-foreground/65">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {list?.suggestions.length === 0 && <Empty title={text({ en: "Nothing here yet", de: "Hier ist noch nichts" })}>{text({ en: "Choose a part in the menu and start with the first sentence.", de: "Such dir im Menü einen Bereich aus und fang mit dem ersten Satz an." })}</Empty>}
      <ul>
        {list?.suggestions.map((entry) => (
          <li key={entry.id} className="border-t border-border/70 py-4">
            <p lang="en" className="max-w-[76ch] whitespace-pre-wrap break-words text-foreground/70">{entry.source}</p>
            <p lang={entry.language} className="mt-1 max-w-[76ch] whitespace-pre-wrap break-words text-lg font-semibold">{entry.words}</p>
            <p className="mt-1.5 text-foreground/65">{text(STATES[entry.status])}{entry.gone && entry.status !== "accepted" ? `, ${text({ en: "the original is gone", de: "das Original gibt es nicht mehr" })}` : ""}</p>
            {entry.reason && <p className="mt-1.5 max-w-[70ch] break-words border-l-2 border-amber-300 pl-4">{entry.reason}</p>}
            {(entry.status === "waiting" || entry.status === "declined") && <button type="button" onClick={() => void withdraw(entry.id)} className="btn btn-sm btn-line mt-3">{entry.status === "waiting" ? text({ en: "Take back", de: "Zurücknehmen" }) : text({ en: "Remove", de: "Entfernen" })}</button>}
          </li>
        ))}
      </ul>
      {list && list.pages > 1 && (
        <nav aria-label={text({ en: "Pages", de: "Seiten" })} className="mt-6 flex items-center gap-4">
          <button type="button" disabled={list.page === 0} onClick={() => setPage(list.page - 1)} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Newer", de: "Neuere" })}</button>
          <span className="tabular-nums text-foreground/65">{text({ en: `${list.page + 1} of ${list.pages}`, de: `${list.page + 1} von ${list.pages}` })}</span>
          <button type="button" disabled={list.page + 1 >= list.pages} onClick={() => setPage(list.page + 1)} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Older", de: "Ältere" })}</button>
        </nav>
      )}
    </>
  )
}
