import { notFound } from "next/navigation"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"
import { findUseCase } from "@/lib/use-cases"

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const entry = findUseCase((await params).slug)
  if (!entry) return {}
  const text = await getText()
  return buildPageMetadata({
    title: `${text(entry.title)} | VectoBeat`,
    description: text(entry.intro),
    path: `/use-cases/${entry.slug}`,
    language: text.language,
  })
}

export default async function UseCasePage({ params }: Props) {
  const entry = findUseCase((await params).slug)
  if (!entry) notFound()
  const text = await getText()
  const plan = MEMBERSHIP_TIERS[entry.plan]

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader ground="violet" object={entry.object} title={text(entry.title)} intro={text(entry.intro)} actions={<SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />} />

        <section className="wrap">
          <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "How it goes", de: "So läuft das ab" })}</h2>
          <ol className="mt-8 border-t border-border">
            {entry.evening.map((step) => (
              <li key={step.time} className="enter grid gap-x-10 gap-y-2 border-b border-border py-7 md:grid-cols-[130px_minmax(0,1fr)_auto] md:items-baseline">
                <span className="font-display text-3xl font-extrabold tabular-nums text-primary">{step.time}</span>
                <div>
                  <h3 className="text-2xl font-semibold">{text(step.title)}</h3>
                  <p className="mt-1 max-w-[56ch] text-lg text-foreground/70">{text(step.body)}</p>
                </div>
                {step.command && <code className="justify-self-start rounded-md bg-card px-3 py-1.5 font-mono text-[17px] ring-1 ring-border">{step.command}</code>}
              </li>
            ))}
          </ol>
        </section>

        <section className="wrap grid gap-x-14 gap-y-8 pt-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Set it up once", de: "Einmal einstellen" })}</h2>
            <p className="mt-4 text-lg text-foreground/70">{text({ en: "Three commands, or three switches in the Control Panel.", de: "Drei Befehle oder drei Schalter im Control Panel." })}</p>
          </div>
          <dl className="border-t border-border">
            {entry.setup.map((item) => (
              <div key={item.command} className="border-b border-border py-5">
                <dt className="font-mono text-lg font-semibold text-primary">{item.command}</dt>
                <dd className="mt-1 text-lg text-foreground/75">{text(item.why)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="wrap pt-24">
          <p className="max-w-[40ch] text-2xl leading-snug sm:text-3xl">
            {text({ en: "Our tip: ", de: "Unser Tipp: " })}
            <SmartLink link={LINKS.pricing} className="font-display font-extrabold text-primary underline decoration-2 underline-offset-4">
              {plan.name}
            </SmartLink>
            . {text(entry.planWhy)}
          </p>
        </section>

        <ClosingCta title={text({ en: "Try it tonight.", de: "Probier es heute Abend aus." })} object={entry.object} second={LINKS.commands} />
      </main>
      <Footer />
    </div>
  )
}
