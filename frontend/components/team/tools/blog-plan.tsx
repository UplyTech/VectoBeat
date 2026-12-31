"use client"

import { useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react"
import { ArticleText } from "@/components/blog/article-text"
import { AUTHOR_WORDS, CATEGORY_WORDS } from "@/components/blog/words"
import { useSort } from "@/components/panel/use-sort"
import type { TeamPlan, TeamTexts } from "@/lib/blog/plan"
import { useLocale, useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { BackLinkButton, Choices, Heading, Labelled, Line, State, SureButton, useTeamAction, useTeamData } from "../parts"

const ROUTE = "/api/team/blog"
type Article = TeamPlan["articles"][number]
type Act = (_step: string, _fields: Record<string, unknown>, _done?: string) => Promise<boolean>
const ZONE = "Europe/Berlin"
/** So many waiting articles are listed at first. The next weeks matter, the rest is one tap away. */
const FIRST = 12

/** The series of articles: when the next one comes, and in which order. */
export function BlogPlan({ plan, onChange, reload, onOpen }: { plan: TeamPlan; onChange: (_plan: TeamPlan) => void; reload: () => Promise<void>; onOpen: (_slug: string) => void }) {
  const text = useText()
  const language = useUiLanguage()
  const { run, busy } = useTeamAction()
  const [note, setNote] = useState("")
  const [all, setAll] = useState(false)
  const act: Act = async (step, fields, done) => {
    const answer = await run(ROUTE, "POST", { step, ...fields }, done)
    // Also after a refusal: then something has changed that is not on this page yet.
    await reload()
    return answer !== null
  }
  const group = (state: Article["state"]) => plan.articles.filter((article) => article.state === state)
  const [waiting, skipped, out] = [group("waiting"), group("skipped"), group("out").sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""))]

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= waiting.length) return
    const next = waiting.toSpliced(from, 1).toSpliced(to, 0, waiting[from])
    // The dates stay in their places, only the articles move.
    const shown = next.map((article, index) => ({ ...article, at: waiting[index].at }))
    onChange({ ...plan, articles: [...shown, ...skipped, ...out] })
    setNote(text({ en: `${waiting[from].titles.en}: now number ${to + 1} of ${waiting.length}`, de: `${waiting[from].titles.de}: jetzt Platz ${to + 1} von ${waiting.length}` }))
    void act("move", { slug: waiting[from].slug, before: next[to + 1]?.slug })
  }
  const { list, start, mark } = useSort<HTMLOListElement>(move)
  const titleOf = (article: Article) => article.titles[language === "de" ? "de" : "en"]
  const open = (article: Article) => <button type="button" onClick={() => onOpen(article.slug)} className="btn btn-sm btn-line">{text({ en: "Read and change", de: "Ansehen und ändern" })}</button>
  const arrow = "flex size-9 items-center justify-center rounded-lg text-foreground/60 hover:text-foreground disabled:opacity-25"

  if (!plan.articles.length) return <p className="text-foreground/70">{text({ en: "There are no prepared articles on this server.", de: "Auf diesem Server liegen keine vorbereiteten Artikel." })}</p>
  return (
    <>
      <PlanState plan={plan} next={waiting[0] ? titleOf(waiting[0]) : ""} left={waiting.length} busy={busy} act={act} />
      {waiting.length > 0 && (
        <>
          <Heading>{text({ en: "What comes next", de: "Was als Nächstes kommt" })}</Heading>
          <p className="mb-3 text-foreground/65">{text({ en: "Drag an article to another place to change the order.", de: "Zieh einen Artikel an eine andere Stelle, um die Reihenfolge zu ändern." })}</p>
          <p role="status" className="sr-only">{note}</p>
          <ol ref={list}>
            {(all ? waiting : waiting.slice(0, FIRST)).map((article, i) => (
              <li key={article.slug} data-row={i} onPointerDown={start} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border/70 py-3", mark(i))}>
                <span data-handle className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-foreground/45 active:cursor-grabbing"><GripVertical aria-hidden size={18} /></span>
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block break-words font-semibold">{titleOf(article)}</span>
                  <About article={article}>{article.at ? <When at={article.at} /> : text({ en: `Place ${i + 1}`, de: `Platz ${i + 1}` })}</About>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={text({ en: `Move ${article.titles.en} up`, de: `${article.titles.de} nach oben` })} className={arrow}><ArrowUp aria-hidden size={17} /></button>
                  <button type="button" disabled={i === waiting.length - 1} onClick={() => move(i, i + 1)} aria-label={text({ en: `Move ${article.titles.en} down`, de: `${article.titles.de} nach unten` })} className={arrow}><ArrowDown aria-hidden size={17} /></button>
                  {open(article)}
                  <button type="button" disabled={busy} onClick={() => void act("skip", { slug: article.slug }, text({ en: "Skipped. It is below under Skipped.", de: "Übersprungen. Er steht unten bei Übersprungen." }))} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Skip", de: "Überspringen" })}</button>
                  {plan.state !== "new" && <SureButton disabled={busy} question={text({ en: "Publish it now? The plan goes on as before.", de: "Jetzt veröffentlichen? Der Plan läuft weiter wie bisher." })} yes={text({ en: "Publish", de: "Veröffentlichen" })} onYes={() => act("now", { slug: article.slug }, text({ en: "Published", de: "Veröffentlicht" }))}>{text({ en: "Show now", de: "Sofort zeigen" })}</SureButton>}
                </span>
              </li>
            ))}
          </ol>
          {!all && waiting.length > FIRST && <button type="button" onClick={() => setAll(true)} className="btn btn-line mt-5">{text({ en: `Show all ${waiting.length} articles`, de: `Alle ${waiting.length} Artikel zeigen` })}</button>}
        </>
      )}
      {skipped.length > 0 && (
        <>
          <Heading>{text({ en: "Skipped", de: "Übersprungen" })}</Heading>
          <ul>
            {skipped.map((article) => (
              <Line key={article.slug} title={titleOf(article)} side={<>{open(article)}<button type="button" disabled={busy} onClick={() => void act("back", { slug: article.slug }, text({ en: "Back in the plan", de: "Wieder im Plan" }))} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Bring back", de: "Zurückholen" })}</button></>}>
                <About article={article} />
              </Line>
            ))}
          </ul>
        </>
      )}
      {out.length > 0 && (
        <>
          <Heading>{text({ en: "Already out", de: "Schon erschienen" })}</Heading>
          <ul>
            {out.map((article) => (
              <Line
                key={article.slug}
                title={<Link href={`/blog/${article.slug}`} className="hover:text-primary">{titleOf(article)}</Link>}
                side={<>{open(article)}<SureButton disabled={busy} question={text({ en: "Take it off the website?", de: "Von der Website nehmen?" })} yes={text({ en: "Take off", de: "Entfernen" })} onYes={() => act("hide", { slug: article.slug }, text({ en: "Off the website. It is under Skipped now.", de: "Nicht mehr auf der Website. Er steht jetzt bei Übersprungen." }))}>{text({ en: "Take off", de: "Entfernen" })}</SureButton></>}
              >
                <About article={article}>{article.at && <When at={article.at} />}, <Reads count={article.views} /></About>
              </Line>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

export function Reads({ count }: { count: number }) {
  const text = useText()
  const locale = useLocale()
  return <>{count === 1 ? text({ en: "read once", de: "1 Mal gelesen" }) : text({ en: `read ${count.toLocaleString(locale)} times`, de: `${count.toLocaleString(locale)} Mal gelesen` })}</>
}

function When({ at }: { at: string }) {
  const locale = useLocale()
  return <time dateTime={at}>{new Date(at).toLocaleString(locale, { weekday: "short", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: ZONE })}</time>
}

function About({ article, children }: { article: Article; children?: ReactNode }) {
  const text = useText()
  const facts = [CATEGORY_WORDS[article.category], AUTHOR_WORDS[article.author], article.long && { en: "long", de: "lang" }, article.needs && { en: `needs ${article.needs === "pro" ? "Pro" : "Starter"}`, de: `braucht ${article.needs === "pro" ? "Pro" : "Starter"}` }, article.edited.length > 0 && { en: "changed", de: "geändert" }]
  return <span className="block text-foreground/65">{children}{children ? ", " : ""}{facts.flatMap((fact) => (fact ? [text(fact)] : [])).join(", ")}</span>
}

function PlanState({ plan, next, left, busy, act }: { plan: TeamPlan; next: string; left: number; busy: boolean; act: Act }) {
  const text = useText()
  const at = plan.articles.find((article) => article.state === "waiting")?.at
  return (
    <section className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 rounded-2xl border border-border bg-card p-5 sm:p-7">
      <div className="min-w-0 flex-1 basis-80">
        <h2 className="font-sans text-xl font-semibold tracking-normal">
          {plan.state === "new" && text({ en: "The plan has not started yet", de: "Der Plan ist noch nicht gestartet" })}
          {plan.state === "running" && text({ en: "The plan is running", de: "Der Plan läuft" })}
          {plan.state === "paused" && text({ en: "The plan is paused", de: "Der Plan ist angehalten" })}
          {plan.state === "done" && text({ en: "All articles are out", de: "Alle Artikel sind erschienen" })}
        </h2>
        <p className="mt-2 max-w-[60ch] text-foreground/75">
          {plan.state === "new" && text({ en: `It begins with “${next}”, at once. After that one article follows every ${plan.everyDays} days.`, de: `Los geht es sofort mit „${next}“. Danach folgt alle ${plan.everyDays} Tage ein Artikel.` })}
          {plan.state === "running" && at && <>{text({ en: `Next is “${next}”, on`, de: `Als Nächstes kommt „${next}“, am` })} <When at={at} />.</>}
          {plan.state === "paused" && text({ en: `Nothing comes out until you let it go on. Next would be “${next}”.`, de: `Es erscheint nichts, bis du ihn fortsetzt. Als Nächstes käme „${next}“.` })}
          {plan.state === "done" && text({ en: "You can bring back skipped ones, or write articles of your own.", de: "Du kannst übersprungene zurückholen oder eigene Artikel schreiben." })}
        </p>
        {left > 0 && <p className="mt-1 text-foreground/60">{left === 1 ? text({ en: "1 article waits.", de: "1 Artikel wartet." }) : text({ en: `${left} articles wait.`, de: `${left} Artikel warten.` })}</p>}
        <div className="mt-5">
          {plan.state === "new" && left > 0 && <SureButton className="btn btn-flow" disabled={busy} question={text({ en: "Publish the first article and start the plan?", de: "Ersten Artikel veröffentlichen und Plan starten?" })} yes={text({ en: "Yes, start", de: "Ja, starten" })} onYes={() => act("start", {}, text({ en: "The first article is out, the plan is running", de: "Der erste Artikel ist da, der Plan läuft" }))}>{text({ en: "Publish the first article and start the plan", de: "Ersten Artikel veröffentlichen und Plan starten" })}</SureButton>}
          {plan.state === "running" && <button type="button" disabled={busy} onClick={() => void act("pause", {}, text({ en: "Paused", de: "Angehalten" }))} className="btn btn-line disabled:opacity-50">{text({ en: "Pause", de: "Anhalten" })}</button>}
          {plan.state === "paused" && <button type="button" disabled={busy} onClick={() => void act("resume", {}, text({ en: "The plan goes on", de: "Der Plan geht weiter" }))} className="btn btn-flow disabled:opacity-50">{text({ en: "Go on", de: "Fortsetzen" })}</button>}
        </div>
      </div>
      {plan.state !== "done" && (
        <Labelled label={text({ en: "Comes out at", de: "Erscheint um" })} hint={text({ en: "Time in Germany", de: "Uhrzeit in Deutschland" })}>
          <select value={plan.hour} disabled={busy} onChange={(event) => void act("hour", { hour: Number(event.target.value) }, text({ en: "Time saved", de: "Uhrzeit gespeichert" }))} className="field w-36">
            {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{text({ en: `${String(hour).padStart(2, "0")}:00`, de: `${hour} Uhr` })}</option>)}
          </select>
        </Labelled>
      )}
    </section>
  )
}

/** One article of the plan in both languages, to read and to change. */
export function PlanArticle({ slug, edited, onClose, reload }: { slug: string; edited: string[]; onClose: () => void; reload: () => Promise<void> }) {
  const text = useText()
  const page = useUiLanguage()
  const { data, failed, reload: again } = useTeamData<{ texts: TeamTexts }>(ROUTE, { slug })
  const { run, busy } = useTeamAction()
  const [language, setLanguage] = useState<keyof TeamTexts>(page === "de" ? "de" : "en")
  const [writing, setWriting] = useState(false)
  const article = data?.texts[language]
  const save = async (words: Record<string, FormDataEntryValue> | null) => {
    if (!(await run(ROUTE, "POST", { step: "edit", slug, language, text: words }, words ? text({ en: "Saved", de: "Gespeichert" }) : text({ en: "Back to the first version", de: "Wieder die erste Fassung" })))) return
    setWriting(false)
    await Promise.all([again(), reload()])
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void save(Object.fromEntries(new FormData(event.currentTarget)))
  }
  return (
    <>
      <BackLinkButton onClick={onClose}>{text({ en: "All articles", de: "Alle Artikel" })}</BackLinkButton>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <Choices label={text({ en: "Language", de: "Sprache" })} value={language} options={[{ value: "de", label: "Deutsch" }, { value: "en", label: "English" }]} onChange={(next) => { setLanguage(next); setWriting(false) }} />
        {!writing && (
          <span className="flex flex-wrap items-center gap-2.5">
            {edited.includes(language) && <SureButton disabled={busy} question={text({ en: "Drop your changes?", de: "Deine Änderungen verwerfen?" })} yes={text({ en: "Drop", de: "Verwerfen" })} onYes={() => save(null)}>{text({ en: "Back to the first version", de: "Zur ersten Fassung zurück" })}</SureButton>}
            <button type="button" onClick={() => setWriting(true)} className="btn btn-sm btn-line">{text({ en: "Change", de: "Ändern" })}</button>
          </span>
        )}
      </div>
      <State data={data} failed={failed} onRetry={again}>
        {article && (writing ? (
          <form key={language} onSubmit={submit} className="grid max-w-3xl gap-5">
            <Labelled label={text({ en: "Title", de: "Titel" })}><input name="title" required maxLength={180} defaultValue={article.title} className="field" /></Labelled>
            <Labelled label={text({ en: "Short text", de: "Kurztext" })} hint={text({ en: "At most 160 characters.", de: "Höchstens 160 Zeichen." })}><textarea name="excerpt" required rows={2} maxLength={160} defaultValue={article.excerpt} className="field" /></Labelled>
            <Labelled label={text({ en: "Text", de: "Text" })} hint={text({ en: "The other language does not change with it.", de: "Die andere Sprache ändert sich nicht mit." })}><textarea name="content" required rows={26} defaultValue={article.content} className="field font-mono" /></Labelled>
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-50">{text({ en: "Save", de: "Speichern" })}</button>
              <button type="button" onClick={() => setWriting(false)} className="btn btn-line">{text({ en: "Cancel", de: "Abbrechen" })}</button>
            </div>
          </form>
        ) : (
          <article lang={language} className="reading overflow-x-clip rounded-xl px-5 py-8 sm:px-14 sm:py-12">
            <h1 className="max-w-[24ch] text-4xl font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-5xl">{article.title}</h1>
            <p className="mt-4 max-w-[56ch] text-xl">{article.excerpt}</p>
            <div className="mt-10 max-w-[44rem]"><ArticleText content={article.content} language={language} /></div>
          </article>
        ))}
      </State>
    </>
  )
}
