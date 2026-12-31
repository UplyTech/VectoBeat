import { Words } from "@/components/site/words"
import { Check, X } from "lucide-react"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { DiscordInvite } from "@/components/site/discord-invite"
import { Band, Head, Photo } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { BOT_PERMISSIONS, NOT_ASKED } from "@/lib/bot-permissions"
import { discordInviteWords } from "@/lib/invite-words"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "What the bot may do on your server | VectoBeat", de: "Was der Bot auf deinem Server darf | VectoBeat" }),
    description: text({ en: "The nine rights VectoBeat asks for when you invite it, each with its reason. No administrator rights.", de: "Die neun Rechte, die VectoBeat beim Einladen braucht, jedes mit Begründung. Keine Administrator-Rechte." }),
    path: "/permissions",
    language: text.language,
  })
}

export default async function PermissionsPage() {
  const text = await getText()
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          scene="locks" form="split"
          title={text({ en: "It plays music. That is all it may do.", de: "Er spielt Musik. Mehr darf er nicht." })}
          intro={text({ en: "Discord shows you a list before a bot joins. Here is the same list with the reason for each line.", de: "Bevor ein Bot beitritt, zeigt dir Discord eine Liste. Hier ist dieselbe Liste, mit dem Grund für jede Zeile." })}
          actions={<SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />}
        />

        <section className="wrap grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <ul className="space-y-6">
            {BOT_PERMISSIONS.map((right) => (
              <li key={right.name.en} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3">
                <Check aria-hidden className="mt-1 text-emerald-400" size={22} />
                <div>
                  <h2 className="font-sans text-xl font-semibold tracking-normal"><Words>{text(right.name)}</Words></h2>
                  <p className="mt-0.5 text-lg text-foreground/70">{text(right.why)}</p>
                </div>
              </li>
            ))}
          </ul>
          <DiscordInvite rights={BOT_PERMISSIONS.slice(0, 6).map((right) => text(right.name))} words={text(discordInviteWords)} className="lg:sticky lg:top-24" />
        </section>

        <Band tone="violet" className="mt-24">
          <Head title={text({ en: "What it never asks for", de: "Wonach er nie fragt" })} />
          <ul className="mt-9 grid gap-x-12 gap-y-4 text-xl font-semibold sm:text-2xl sm:grid-cols-2">
            {text(NOT_ASKED).map((right) => (
              <li key={right} className="flex items-center gap-3"><X aria-hidden size={24} className="shrink-0" />{right}</li>
            ))}
          </ul>
          <p className="mt-10 max-w-[62ch] text-xl">
            {text({
              en: "If you want it gone, right-click its name and remove it, like any member. The music stops, and nothing stays behind on your server.",
              de: "Wenn du ihn loswerden willst: Rechtsklick auf seinen Namen, entfernen, wie bei jedem Mitglied. Die Musik stoppt, und auf deinem Server bleibt nichts zurück.",
            })}
          </p>
        </Band>
        <section className="wrap grid items-center gap-x-16 gap-y-12 pt-24 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
          <div>
          <Head title={text({ en: "Does it read along?", de: "Liest er mit?" })} />
          <div className="mt-6 max-w-[60ch] space-y-4 text-xl leading-relaxed text-foreground/85">
            <p>
              {text({
                en: "The bot only looks at the first characters of a message: does it start with your prefix, such as !play, or with the bot's name? If not, the bot drops it at once. Nothing you write is stored or passed on.",
                de: "Er schaut nur auf die ersten Zeichen einer Nachricht: Beginnt sie mit deinem Präfix, etwa !play, oder mit seinem Namen? Wenn nicht, lässt er sie sofort fallen. Gespeichert oder weitergegeben wird nichts, was ihr schreibt.",
              })}
            </p>
            <p>
              {text({
                en: "You don't want even that? Switch prefix commands off in the Control Panel. Slash commands like /play work without it.",
                de: "Du willst nicht mal das? Dann schalte die Präfix-Befehle im Control Panel aus. Slash-Befehle wie /play brauchen das nicht.",
              })}
            </p>
          </div>
          </div>
          <Photo scene="mail" tilt={1.5} caption={text({ en: "Not his mail. He leaves it closed.", de: "Nicht seine Post. Er lässt sie zu." })} />
        </section>
        <ClosingCta title={text({ en: "Now you know what you are agreeing to.", de: "Jetzt weißt du, wozu du Ja sagst." })} object="lock" />
      </main>
      <Footer />
    </div>
  )
}
