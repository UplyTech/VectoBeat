import { GuidePicture } from "@/components/site/guide-picture"
import { Shot } from "@/components/site/shot"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { notFound } from "next/navigation"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { CopyCommand } from "@/components/blog/copy-command"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { GUIDE, GUIDE_SCENES, findArticle } from "@/lib/guide"
import { breadcrumbs, jsonLd } from "@/lib/json-ld"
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
  const howTo = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: text(article.title),
    totalTime: `PT${article.minutes}M`,
    step: article.steps.map((step) => ({ "@type": "HowToStep", name: text(step.title), text: `${text(step.body)}${step.command ? ` ${typeof step.command === "string" ? step.command : text(step.command)}` : ""}` })),
  }

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([howTo, breadcrumbs(text.language, [["VectoBeat", "/"], [text(LINKS.guide.label), "/guide"], [text(article.title), `/guide/${article.slug}`]])])} />
      <Navigation />
      <main>
        <PageHeader scene={GUIDE_SCENES[article.slug] ?? "night"} form="split" title={text(article.title)} intro={text(article.intro)} />
        <div className="wrap grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_260px]">
        <article>
          <Link href="/guide" className="inline-flex items-center gap-2 text-foreground/65 hover:text-primary">
            <ArrowLeft size={18} aria-hidden /> {text(LINKS.guide.label)}
          </Link>
          <ol className="mt-10 space-y-16">
            {article.steps.map((step, i) => {
              const command = typeof step.command === "object" ? text(step.command) : step.command
              return (
                <li key={step.title.en} className={step.picture ? "grid items-center gap-x-10 gap-y-6 md:grid-cols-[minmax(0,1fr)_minmax(0,340px)]" : undefined}>
                  <div>
                    <h2 className="flex gap-4 text-3xl font-extrabold sm:text-4xl"><span className="text-primary">{i + 1}</span>{text(step.title)}</h2>
                    <p className="mt-3 max-w-[54ch] text-xl leading-relaxed text-foreground/85">{text(step.body)}</p>
                    {command && <div className="mt-5 max-w-md"><CopyCommand command={command} /></div>}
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
        </div>
      </main>
      <Footer />
    </div>
  )
}
