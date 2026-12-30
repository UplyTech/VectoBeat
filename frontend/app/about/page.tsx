export const dynamic = "force-dynamic"

import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { LiveNumbers } from "@/components/site/live-numbers"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { COMPANY_WEBSITE } from "@/lib/legal/company"
import { getSiteNumbers } from "@/lib/site-numbers"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "About | VectoBeat, the Discord music bot", de: "Über uns | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "Who builds VectoBeat, why it exists and what it runs on. An open project by UplyTech.", de: "Wer VectoBeat entwickelt, warum es den Bot gibt und worauf er läuft. Ein offenes Projekt von UplyTech." }),
    path: "/about",
    keywords: ["about vectobeat", "uplytech", "discord music bot open source"],
    language: text.language,
  })
}

export default async function AboutPage() {
  const [text, metrics] = await Promise.all([getText(), getSiteNumbers().then((numbers) => numbers?.home ?? null)])

  const promises = text({
    en: [
      ["You can look inside", "The source code is on GitHub. Anyone can read it, report a bug or suggest a change."],
      ["Real numbers", "What the statistics page shows comes straight from the running bot. If something is down, you see it there."],
      ["Little data", "We store what the bot needs for your server. You export or delete it in your account."],
      ["One developer you can reach", "Questions land with the person who wrote the code, not in a queue of canned answers."],
    ],
    de: [
      ["Du kannst hineinschauen", "Der Quellcode liegt auf GitHub. Jeder kann ihn lesen, einen Fehler melden oder eine Änderung vorschlagen."],
      ["Echte Zahlen", "Was die Statistikseite zeigt, kommt direkt vom laufenden Bot. Fällt etwas aus, siehst du es dort."],
      ["Wenig Daten", "Wir speichern, was der Bot für deinen Server braucht. In deinem Konto kannst du es exportieren oder löschen."],
      ["Ein Entwickler, den du erreichst", "Fragen landen bei dem, der den Code geschrieben hat, nicht bei Textbausteinen."],
    ],
  })

  const stack = text({
    en: [
      ["The bot", "Python 3.11 with discord.py. It splits itself into shards as the number of servers grows."],
      ["The music", "Lavalink v4 fetches and plays the songs, with fades between them and automatic reconnects."],
      ["This website", "Next.js 16, React 19, TypeScript and Tailwind CSS."],
      ["The data", "MySQL through Prisma, Redis for everything that has to be quick."],
      ["Payment", "Stripe. We never see your card."],
      ["Running it", "Docker Compose, tests and builds through GitHub Actions."],
    ],
    de: [
      ["Der Bot", "Python 3.11 mit discord.py. Mit der Zahl der Server teilt er sich selbst in Shards auf."],
      ["Die Musik", "Lavalink v4 holt und spielt die Lieder, mit Überblendung und automatischem Neuverbinden."],
      ["Diese Website", "Next.js 16, React 19, TypeScript und Tailwind CSS."],
      ["Die Daten", "MySQL über Prisma, Redis für alles, was schnell gehen muss."],
      ["Die Bezahlung", "Stripe. Deine Karte sehen wir nie."],
      ["Der Betrieb", "Docker Compose, Tests und Builds über GitHub Actions."],
    ],
  })

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          ground="violet"
          object="headphones"
          title={text({ en: "Built because other bots kept stopping.", de: "Entstanden, weil andere Bots ständig ausfielen." })}
          intro={text({ en: "VectoBeat started in a voice channel where the music broke off once again. Today it is a bot, a control panel and an open project.", de: "VectoBeat begann in einem Sprachkanal, in dem die Musik wieder einmal abbrach. Heute ist es ein Bot, ein Control Panel und ein offenes Projekt." })}
        />

        <section className="wrap grid gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "The story", de: "Die Geschichte" })}</h2>
          <div className="max-w-[64ch] space-y-5 text-lg leading-relaxed text-foreground/80">
            <p>{text({ en: "There were plenty of music bots. They lagged, went offline without a word, or put the volume control behind a paywall.", de: "Musikbots gab es genug. Sie ruckelten, gingen wortlos offline oder verlangten Geld für den Lautstärkeregler." })}</p>
            <p>{text({ en: "So we wrote our own. First for one server, then for friends, then with a control panel, because nobody wants to learn fifty commands to change one setting.", de: "Also haben wir einen eigenen geschrieben. Erst für einen Server, dann für Freunde, dann mit einem Control Panel, denn niemand will fünfzig Befehle lernen, um eine Einstellung zu ändern." })}</p>
            <p>
              {text({ en: "VectoBeat is a project of ", de: "VectoBeat ist ein Projekt von " })}
              <a href={COMPANY_WEBSITE} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-4">
                UplyTech
              </a>
              {text({ en: ". The lead developer is VectoDE, who you also meet on the Discord server.", de: ". Hauptentwickler ist VectoDE, den du auch auf dem Discord-Server triffst." })}
            </p>
          </div>
        </section>

        <section className="wrap pt-28">
          <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "What we stick to", de: "Woran wir uns halten" })}</h2>
          <dl className="mt-8 grid gap-x-14 border-t border-border md:grid-cols-2">
            {promises.map(([title, body]) => (
              <div key={title} className="border-b border-border py-6">
                <dt className="text-xl font-semibold">{title}</dt>
                <dd className="mt-1.5 text-lg text-foreground/70">{body}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap gap-3">
            <SmartLink link={LINKS.github} className="btn btn-line" />
            <SmartLink link={LINKS.roadmap} className="btn btn-line" />
          </div>
        </section>

        <LiveNumbers metrics={metrics} className="wrap pt-28" />

        <section className="wrap grid gap-x-14 gap-y-8 pt-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Under the hood", de: "Unter der Haube" })}</h2>
            <p className="mt-4 text-lg text-foreground/70">
              <SmartLink link={LINKS.technology} className="font-medium text-primary underline underline-offset-4">
                {text({ en: "Every library with its licence", de: "Alle Bibliotheken mit Lizenz" })}
              </SmartLink>
            </p>
          </div>
          <dl className="border-t border-border">
            {stack.map(([title, body]) => (
              <div key={title} className="grid gap-x-8 gap-y-1 border-b border-border py-5 sm:grid-cols-[170px_minmax(0,1fr)]">
                <dt className="text-lg font-semibold">{title}</dt>
                <dd className="text-lg text-foreground/70">{body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <ClosingCta title={text({ en: "Come over and say hello.", de: "Komm vorbei und sag Hallo." })} object="bubble" second={LINKS.discord} ground="orange" />
      </main>
      <Footer />
    </div>
  )
}
