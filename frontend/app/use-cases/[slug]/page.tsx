import { notFound } from "next/navigation"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { CopyCommand } from "@/components/blog/copy-command"
import { Band, Head } from "@/components/site/blocks"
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
        <PageHeader scene={entry.scene} form="poster" title={text(entry.title)} intro={text(entry.intro)} actions={<SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />} />

        <section className="wrap pb-24">
          <Head title={text({ en: "How it goes", de: "So läuft das ab" })} />
          <ol className="relative mt-12 space-y-10 before:absolute before:bottom-3 before:left-[0.55rem] before:top-3 before:w-1.5 before:bg-primary md:before:left-[9.05rem]">
            {entry.evening.map((step) => (
              <li key={step.time} className="relative grid gap-x-16 gap-y-1 pl-11 md:grid-cols-[7.5rem_minmax(0,1fr)] md:pl-0">
                <span aria-hidden className="absolute left-0 top-1.5 size-6 rounded-full border-[6px] border-primary bg-background md:left-[8.5rem]" />
                <span className="font-display text-3xl font-extrabold tabular-nums md:text-right">{step.time}</span>
                <div className="md:pl-4">
                  <h3 className="font-display text-2xl font-extrabold sm:text-3xl">{text(step.title)}</h3>
                  <p className="mt-2 max-w-[56ch] text-xl leading-relaxed text-foreground/85">{text(step.body)}</p>
                  {step.command && <div className="mt-4 max-w-lg"><CopyCommand command={step.command} /></div>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <Band tone="violet">
          <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <Head title={text({ en: "Set it up once", de: "Einmal einstellen" })} body={text({ en: "Three commands, or three switches in the Control Panel.", de: "Drei Befehle oder drei Schalter im Control Panel." })} />
            <ul className="space-y-7">
              {entry.setup.map((item) => (
                <li key={item.command}>
                  <p className="mb-2.5 text-xl">{text(item.why)}</p>
                  <CopyCommand command={item.command} />
                </li>
              ))}
            </ul>
          </div>
        </Band>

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
