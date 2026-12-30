import { CompareCheck } from "@/components/compare-check"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { PageHeader } from "@/components/site/page-header"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Compare music bots | VectoBeat", de: "Musikbots vergleichen | VectoBeat" }),
    description: text({ en: "Nine questions that show whether a Discord music bot suits your server. Answer them for your current bot and compare.", de: "Neun Fragen zeigen dir, ob ein Musikbot zu deinem Discord-Server passt. Beantworte sie für deinen jetzigen Bot und vergleiche." }),
    path: "/compare",
    keywords: ["best discord music bot", "compare discord music bots", "discord music bot alternative"],
    language: text.language,
  })
}

export default async function ComparePage() {
  const text = await getText()
  const move = text({
    en: [
      ["Leave the old bot in place", "Both can be on the server. They just need different voice channels."],
      ["Bring your playlists", "Paste the link of a playlist after /play. The songs land in the queue, and with Starter you save them."],
      ["Rebuild the DJ role", "/dj add-role with the role you already have. Nobody has to learn anything new."],
      ["Remove the old one after a week", "Not before. Listen for a week whether everything works for you."],
    ],
    de: [
      ["Lass den alten Bot, wo er ist", "Beide können auf dem Server sein. Sie brauchen nur verschiedene Sprachkanäle."],
      ["Nimm deine Playlists mit", "Setz den Link einer Playlist hinter /play. Die Lieder landen in der Warteschlange, mit Starter speicherst du sie."],
      ["Richte die DJ-Rolle ein", "/dj add-role mit der Rolle, die ihr schon habt. Niemand muss etwas neu lernen."],
      ["Entferne den alten nach einer Woche", "Nicht früher. Hör eine Woche lang, ob für dich alles passt."],
    ],
  })
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          form="article"
          title={text({ en: "Nine questions for any music bot", de: "Neun Fragen an jeden Musikbot" })}
          intro={text({ en: "Every bot says it is the best. Ask these questions instead. Two of our own answers are no.", de: "Jeder Bot nennt sich der beste. Stell lieber diese Fragen. Zwei unserer eigenen Antworten sind Nein." })}
        />
        <section className="wrap">
          <CompareCheck />
        </section>
        <section className="wrap grid gap-x-14 gap-y-8 pt-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Switching without a break", de: "Umziehen ohne Pause" })}</h2>
          <ol className="border-t border-border">
            {move.map(([title, body], i) => (
              <li key={title} className="grid grid-cols-[44px_minmax(0,1fr)] border-b border-border py-5">
                <span className="font-display text-2xl font-extrabold text-primary">{i + 1}</span>
                <span>
                  <span className="block text-xl font-semibold">{title}</span>
                  <span className="mt-1 block text-lg text-foreground/70">{body}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <ClosingCta title={text({ en: "The best test takes two minutes.", de: "Der beste Test dauert zwei Minuten." })} object="cassette" ground="orange" />
      </main>
      <Footer />
    </div>
  )
}
