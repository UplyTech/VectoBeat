"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react"
import { useSort } from "@/components/panel/use-sort"
import type { TeamPlan } from "@/lib/blog/plan"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { Heading, Line, SureButton, useTeamAction } from "../parts"
import { ROUTE, PlanState, FIRST, About, When, Reads, type Act, type Article } from "./blog-plan/parts"

export { Reads, PlanArticle } from "./blog-plan/parts"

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
