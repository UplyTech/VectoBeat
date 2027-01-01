import { notFound } from "next/navigation"
import { CopyCommand } from "@/components/blog/copy-command"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { Band, Head } from "@/components/site/blocks"
import { Assemble } from "@/components/site/assemble"
import { PageHeader } from "@/components/site/page-header"
import { Shot } from "@/components/site/shot"
import { SmartLink } from "@/components/site/smart-link"
import { Talk } from "@/components/site/talk"
import { loadArticles } from "@/lib/blog/public"
import { FUNCTIONS, findFunction } from "@/lib/functions"
import { jsonLd } from "@/lib/json-ld"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"
import { buildPageMetadata, siteUrl } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"
import { FunctionQuestions } from "./_parts/function-questions"
import { FunctionNext } from "./_parts/function-next"

export const dynamic = "force-dynamic"

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const entry = findFunction((await params).slug)
  if (!entry) return {}
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: `${text(entry.name)} for Discord | VectoBeat`, de: `${text(entry.name)} für Discord | VectoBeat` }),
    description: text(entry.intro),
    path: `/features/${entry.slug}`,
    language: text.language,
  })
}

export default async function FunctionPage({ params }: Props) {
  const entry = findFunction((await params).slug)
  if (!entry) notFound()
  const text = await getText()
  const reading = (await loadArticles(text.language).catch(() => [])).filter((article) => entry.articles.includes(article.slug)).slice(0, 3)
  const others = entry.next.flatMap((slug) => FUNCTIONS.filter((one) => one.slug === slug))
  const plan = MEMBERSHIP_TIERS[entry.plan].name
  const questions = entry.questions.map((one) => ({ q: text(one.q), a: text(one.a) }))

  return (
    <div className="overflow-x-clip">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd([
          { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: questions.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: text(LINKS.features.label), item: `${siteUrl}/features` }, { "@type": "ListItem", position: 2, name: text(entry.name), item: `${siteUrl}/features/${entry.slug}` }] },
        ])}
      />
      <Navigation />
      <main>
        <PageHeader
          scene={entry.scene}
          form="split"
          title={text(entry.title)}
          intro={text(entry.intro)}
          actions={
            <>
              <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />
              <SmartLink link={LINKS.features} className="btn btn-lg btn-line">{text({ en: "All features", de: "Alle Funktionen" })}</SmartLink>
            </>
          }
        />

        <section className="wrap grid items-center gap-x-14 gap-y-12 pb-20 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          {entry.shot && (
            <figure data-still className={entry.talk ? undefined : "lg:col-span-2 lg:mx-auto lg:w-10/12"}>
              <Assemble><Shot name={`blog/${entry.shot}`} alt="" className="w-full" /></Assemble>
              <figcaption className="mt-3 text-foreground/75">{text({ en: `“${text(entry.name)}” in the Control Panel`, de: `„${text(entry.name)}“ im Control Panel` })}</figcaption>
            </figure>
          )}
          <div className={entry.shot ? undefined : "lg:col-span-2 lg:max-w-2xl"}>
            {entry.talk && (
              <figure>
                <Talk lines={entry.talk} text={text} className="bg-[#2b2d31] py-3 text-lg shadow-[0_22px_50px_rgba(8,2,20,.42)]" />
                <figcaption className="mt-3 text-foreground/75">{text({ en: "And in Discord it goes like this.", de: "Und so läuft es in Discord." })}</figcaption>
              </figure>
            )}
          </div>
        </section>

        <Band tone="violet">
          <Head title={text({ en: "How to do it", de: "So geht's" })} />
          <ol className="mt-11 grid gap-x-12 gap-y-12 lg:grid-cols-3">
            {entry.steps.map((step, i) => (
              <li key={step.title.en}>
                <span aria-hidden className="font-display text-7xl font-extrabold leading-none text-[#ff8a1e]">{i + 1}</span>
                <h3 className="font-display mt-2 text-2xl font-extrabold sm:text-3xl">{text(step.title)}</h3>
                <p className="mb-5 mt-2.5 text-lg leading-relaxed">{text(step.body)}</p>
                {step.command && <CopyCommand command={step.command} />}
              </li>
            ))}
          </ol>
        </Band>

        <section className="wrap py-20 md:py-28">
          <Head title={text({ en: "What else it can do", de: "Was noch drinsteckt" })} />
          <div className="mt-11 gap-x-14 md:columns-2">
            {entry.details.map((detail) => (
              <div key={detail.title.en} className="mb-10 break-inside-avoid">
                <h3 className="font-display text-2xl font-extrabold sm:text-3xl">{text(detail.title)}</h3>
                <p className="mt-2.5 text-lg leading-relaxed text-white/90">{text(detail.body)}</p>
              </div>
            ))}
          </div>
        </section>

        <Band tone="violet" className="border-t border-white/10">
          <p className="font-display max-w-[24ch] text-4xl font-extrabold leading-[1.05] sm:text-6xl">
            {entry.plan === "free" ? text({ en: "Works without paying anything.", de: "Geht, ohne etwas zu bezahlen." }) : text({ en: `Comes with ${plan}.`, de: `Gibt es ab ${plan}.` })}
          </p>
          {entry.planNote && <p className="mt-5 max-w-[54ch] text-xl">{text(entry.planNote)}</p>}
          <SmartLink link={LINKS.pricing} className="btn btn-lg btn-line mt-8">{text({ en: "Compare plans", de: "Pläne vergleichen" })}</SmartLink>
        </Band>

        <FunctionQuestions text={text} questions={questions} />

        <FunctionNext text={text} others={others} reading={reading} entry={entry} />
      </main>
      <Footer />
    </div>
  )
}
