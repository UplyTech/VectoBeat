import { GuidePicture } from "@/components/site/guide-picture"
import { Shot } from "@/components/site/shot"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { notFound } from "next/navigation"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { SmartLink } from "@/components/site/smart-link"
import { GUIDE, findArticle } from "@/lib/guide"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const article = findArticle((await params).slug)
  if (!article) return {}
  const text = await getText()
  return buildPageMetadata({
    title: `${text(article.title)} | ${text({ en: "VectoBeat guide", de: "VectoBeat-Anleitung" })}`,
    description: text(article.intro),
    path: `/guide/${article.slug}`,
    language: text.language,
  })
}

export default async function GuideArticlePage({ params }: Props) {
  const article = findArticle((await params).slug)
  if (!article) notFound()
  const text = await getText()
  const next = GUIDE[GUIDE.indexOf(article) + 1]
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: text(article.title),
    totalTime: `PT${article.minutes}M`,
    step: article.steps.map((step) => ({ "@type": "HowToStep", name: text(step.title), text: `${text(step.body)}${step.command ? ` ${typeof step.command === "string" ? step.command : text(step.command)}` : ""}` })),
  }

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <Navigation />
      <main className="wrap grid gap-x-16 gap-y-12 pt-28 md:pt-36 lg:grid-cols-[minmax(0,1fr)_260px]">
        <article>
          <Link href="/guide" className="inline-flex items-center gap-2 text-foreground/65 hover:text-primary">
            <ArrowLeft size={18} aria-hidden /> {text(LINKS.guide.label)}
          </Link>
          <h1 className="mt-4 max-w-[18ch] text-4xl font-extrabold sm:text-6xl">{text(article.title)}</h1>
          <p className="mt-5 max-w-[56ch] text-xl text-foreground/75">{text(article.intro)}</p>
          <ol className="mt-14 space-y-16">
            {article.steps.map((step, i) => {
              const command = typeof step.command === "object" ? text(step.command) : step.command
              return (
                <li key={step.title.en} className={step.picture ? "grid items-center gap-x-10 gap-y-6 md:grid-cols-[minmax(0,1fr)_minmax(0,340px)]" : undefined}>
                  <div>
                    <h2 className="flex gap-4 text-2xl font-extrabold sm:text-3xl"><span className="text-primary">{i + 1}</span>{text(step.title)}</h2>
                    <p className="mt-3 max-w-[56ch] text-lg leading-relaxed text-foreground/80">{text(step.body)}</p>
                    {command && <code className="mt-4 inline-block rounded-lg border border-border bg-card px-4 py-2.5 font-mono text-lg text-primary">{command}</code>}
                  </div>
                  {step.picture && <GuidePicture name={step.picture} command={command} />}
                  {step.image && <Shot name={step.image} alt="" className="mt-6 w-full rounded-lg border border-border" />}
                </li>
              )
            })}
          </ol>
          {article.after && <p className="mt-8 max-w-[60ch] text-xl text-foreground/85">{text(article.after)}</p>}
          <div className="mt-10 flex flex-wrap gap-3">
            {article.slug === "first-song" && <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />}
            {article.slug === "no-sound" && <SmartLink link={LINKS.status} className="btn btn-lg btn-flow" />}
            {next && (
              <Link href={`/guide/${next.slug}`} className="btn btn-lg btn-line">
                {text({ en: "Next: ", de: "Weiter: " })}
                {text(next.title)}
              </Link>
            )}
          </div>
        </article>
        <nav aria-label={text(LINKS.guide.label)} className="lg:sticky lg:top-28 lg:self-start">
          <ul className="border-l border-border">
            {GUIDE.map((entry) => (
              <li key={entry.slug}>
                <Link
                  href={`/guide/${entry.slug}`}
                  aria-current={entry === article ? "page" : undefined}
                  className={entry === article ? "-ml-px block border-l-2 border-primary py-2 pl-4 font-semibold text-foreground" : "block py-2 pl-4 text-foreground/65 hover:text-foreground"}
                >
                  {text(entry.title)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
      <Footer />
    </div>
  )
}
