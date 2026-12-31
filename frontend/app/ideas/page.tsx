export const dynamic = "force-dynamic"

import { Words } from "@/components/site/words"
import Link from "next/link"
import { IdeaForm } from "@/components/community/idea-form"
import { IdeaRow } from "@/components/community/idea-row"
import { WriteGate } from "@/components/community/write-gate"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { orEmpty } from "@/lib/community/core"
import { gateOf } from "@/lib/community/gate"
import type { Idea, IdeaState } from "@/lib/community/idea-words"
import { listIdeas } from "@/lib/community/ideas"
import { getViewer } from "@/lib/community/viewer"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Ideas for VectoBeat | VectoBeat", de: "Ideen für VectoBeat | VectoBeat" }),
    description: text({ en: "Suggest what VectoBeat should be able to do, vote, and see what happens with it.", de: "Schlag vor, was VectoBeat können soll, stimm ab und sieh, was daraus wird." }),
    path: "/ideas",
    language: text.language,
  })
}

export default async function IdeasPage() {
  const [text, viewer] = await Promise.all([getText(), getViewer()])
  const ideas = await orEmpty((async () => listIdeas(viewer?.id ?? null))(), [])
  const by = (...states: IdeaState[]) => ideas.filter((idea) => states.includes(idea.status))
  const rows = (list: Idea[]) => <ul>{list.map((idea) => <IdeaRow key={`${idea.id}${idea.status}`} idea={idea} signedIn={Boolean(viewer)} staff={Boolean(viewer?.staff)} />)}</ul>
  const [open, coming, done, declined] = [by("open"), [...by("building"), ...by("planned")], by("done"), by("declined")]

  return (
    <div className="min-h-screen">
      <Navigation />
      <main>
        <PageHeader
          scene="ideas" form="split"
          title={text({ en: "What is missing?", de: "Was fehlt dir?" })}
          intro={text({ en: "Say it here. Whatever gets many votes we look at first, and you can see what becomes of it.", de: "Sag es hier. Was viele wollen, sehen wir uns zuerst an, und du siehst, was daraus wird." })}
          actions={<a href="#suggest" className="btn btn-lg btn-flow">{text({ en: "Suggest something", de: "Etwas vorschlagen" })}</a>}
        />

        <section className="wrap pb-20">
          <h2 className="text-3xl font-extrabold sm:text-4xl"><Words>{text({ en: "Vote", de: "Abstimmen" })}</Words></h2>
          {open.length > 0 ? <div className="mt-4">{rows(open)}</div> : <p className="mt-4 max-w-[52ch] text-lg text-foreground/75">{text({ en: "No idea is waiting for votes right now. Yours would be on top at once.", de: "Gerade wartet keine Idee auf Stimmen. Deine stünde sofort ganz oben." })}</p>}
        </section>

        {coming.length > 0 && (
          <section className="bg-[#251049] py-16">
            <div className="wrap">
              <h2 className="text-3xl font-extrabold sm:text-4xl"><Words>{text({ en: "We are on it", de: "Wir sind dran" })}</Words></h2>
              <div className="mt-4">{rows(coming)}</div>
            </div>
          </section>
        )}
        {done.length > 0 && (
          <section id="done" className="wrap scroll-mt-20 py-16">
            <h2 className="text-3xl font-extrabold sm:text-4xl"><Words>{text({ en: "You wanted it, it is there", de: "Gewünscht und jetzt da" })}</Words></h2>
            <div className="mt-4">{rows(done)}</div>
          </section>
        )}
        {declined.length > 0 && (
          <details className="wrap pb-10 pt-4">
            <summary className="font-display w-fit cursor-pointer text-2xl font-extrabold hover:text-primary">{text({ en: "Declined, and why", de: "Abgelehnt, und warum" })}</summary>
            <div className="mt-4">{rows(declined)}</div>
          </details>
        )}

        <section id="suggest" className="wrap scroll-mt-20 pb-24 pt-6">
          <div className="bg-[#251049] p-6 sm:p-12">
            <div className="max-w-2xl">
              <WriteGate start={gateOf(viewer)} title={text({ en: "Suggest something", de: "Etwas vorschlagen" })} back="/ideas#suggest">
                <IdeaForm mails={Boolean(viewer?.member.mailIdeas)} />
              </WriteGate>
            </div>
          </div>
          <p className="mt-6 text-foreground/70">
            {text({ en: "Something is broken? Then the ", de: "Etwas ist kaputt? Dann hilft dir das " })}
            <Link href="/forum" className="text-primary underline underline-offset-4">{text({ en: "forum", de: "Forum" })}</Link>
            {text({ en: " helps you faster.", de: " schneller." })}
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
