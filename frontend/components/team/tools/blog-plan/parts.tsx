"use client"

/** State and articles of the plan. */
import { useState, type FormEvent, type ReactNode } from "react"
import { ArticleText } from "@/components/blog/article-text"
import { AUTHOR_WORDS, CATEGORY_WORDS } from "@/components/blog/words"
import type { TeamPlan, TeamTexts } from "@/lib/blog/plan"
import { useLocale, useText, useUiLanguage } from "@/lib/ui-language"
import { BackLinkButton, Choices, Labelled, State, SureButton, useTeamAction, useTeamData } from "@/components/team/parts"

export const ROUTE = "/api/team/blog"
export type Article = TeamPlan["articles"][number]
export type Act = (_step: string, _fields: Record<string, unknown>, _done?: string) => Promise<boolean>
const ZONE = "Europe/Berlin"

/** So many waiting articles are listed at first. The next weeks matter, the rest is one tap away. */
export const FIRST = 12

export function Reads({ count }: { count: number }) {
  const text = useText()
  const locale = useLocale()
  return <>{count === 1 ? text({ en: "read once", de: "1 Mal gelesen" }) : text({ en: `read ${count.toLocaleString(locale)} times`, de: `${count.toLocaleString(locale)} Mal gelesen` })}</>
}

export function When({ at }: { at: string }) {
  const locale = useLocale()
  return <time dateTime={at}>{new Date(at).toLocaleString(locale, { weekday: "short", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: ZONE })}</time>
}

export function About({ article, children }: { article: Article; children?: ReactNode }) {
  const text = useText()
  const facts = [CATEGORY_WORDS[article.category], AUTHOR_WORDS[article.author], article.long && { en: "long", de: "lang" }, article.needs && { en: `needs ${article.needs === "pro" ? "Pro" : "Starter"}`, de: `braucht ${article.needs === "pro" ? "Pro" : "Starter"}` }, article.edited.length > 0 && { en: "changed", de: "geändert" }]
  return <span className="block text-foreground/65">{children}{children ? ", " : ""}{facts.flatMap((fact) => (fact ? [text(fact)] : [])).join(", ")}</span>
}

export function PlanState({ plan, next, left, busy, act }: { plan: TeamPlan; next: string; left: number; busy: boolean; act: Act }) {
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
