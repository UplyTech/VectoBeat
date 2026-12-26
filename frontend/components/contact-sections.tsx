"use client"

import { InquiryForm } from "@/components/forms/inquiry-form"
import { SUPPORT_EMAIL } from "@/lib/legal/company"
import { DISCORD_SERVER_URL, REPOSITORY_URL } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"

/** Ways to reach the team, what is answered first, and a form without sign-in. Part of the support page. */
export function ContactSections() {
  const text = useText()
  const ways = [
    { href: DISCORD_SERVER_URL, label: "Discord", body: text({ en: "The quickest way. Other server owners read along and often know the answer.", de: "Der schnellste Weg. Andere Serverbesitzer lesen mit und wissen oft die Antwort." }) },
    { href: `mailto:${SUPPORT_EMAIL}`, label: SUPPORT_EMAIL, body: text({ en: "For everything with an invoice, an attachment or a name in it.", de: "Für alles mit Rechnung, Anhang oder persönlichen Angaben." }) },
    { href: `${REPOSITORY_URL}/issues`, label: "GitHub", body: text({ en: "For bugs you can describe and ideas for the code.", de: "Für Fehler, die du beschreiben kannst, und Ideen für den Code." }) },
  ]
  const order = text({
    en: [
      ["At once", "The bot is offline everywhere, data is at risk, or a payment went wrong."],
      ["Next", "Music keeps breaking off, automatic actions do not start, the panel does not save."],
      ["After that", "Something looks odd, a small glitch, single songs that do not play."],
      ["In between", "Wishes, questions about the guide, everything else."],
    ],
    de: [
      ["Sofort", "Der Bot ist überall offline, Daten sind in Gefahr oder eine Zahlung ging schief."],
      ["Als Nächstes", "Musik bricht immer wieder ab, automatische Aktionen starten nicht, das Panel speichert nicht."],
      ["Danach", "Etwas sieht seltsam aus, kleine Fehler, einzelne Songs, die nicht laufen."],
      ["Zwischendurch", "Wünsche, Fragen zur Anleitung, alles andere."],
    ],
  })

  return (
    <>
      <section className="wrap pt-10">
        <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Or like this", de: "Oder so" })}</h2>
        <ul className="mt-8 border-t border-border">
          {ways.map((way) => (
            <li key={way.href} className="border-b border-border">
              <a href={way.href} target={way.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="group grid gap-x-10 gap-y-1 py-5 md:grid-cols-[320px_minmax(0,1fr)]">
                <span className="break-words text-xl font-semibold transition-colors group-hover:text-primary">{way.label}</span>
                <span className="text-lg text-foreground/70">{way.body}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap pt-24">
        <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "What we answer first", de: "Was wir zuerst beantworten" })}</h2>
        <p className="mt-4 max-w-[62ch] text-lg text-foreground/70">
          {text({ en: "You usually hear from us within 2 working days. Servers with Pro or Enterprise come first within each step.", de: "Meist hörst du innerhalb von 2 Werktagen von uns. Server mit Pro oder Enterprise sind innerhalb jeder Stufe zuerst dran." })}
        </p>
        <ol className="mt-8 border-t border-border">
          {order.map(([title, body]) => (
            <li key={title} className="grid gap-x-10 gap-y-1 border-b border-border py-5 md:grid-cols-[320px_minmax(0,1fr)]">
              <span className="font-display text-2xl font-extrabold text-primary">{title}</span>
              <span className="text-lg text-foreground/75">{body}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="write" className="wrap grid scroll-mt-20 gap-x-14 gap-y-8 pt-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <div>
          <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Write without an account", de: "Schreiben ohne Konto" })}</h2>
          <p className="mt-4 text-lg text-foreground/70">{text({ en: "The answer comes by email.", de: "Die Antwort kommt per E-Mail." })}</p>
        </div>
        <InquiryForm
          topic="support"
          subject="Question from the website"
          extras={[
            {
              name: "about",
              label: { en: "What is it about?", de: "Worum geht es?" },
              options: [
                { en: "The bot", de: "Der Bot" },
                { en: "The Control Panel", de: "Das Control Panel" },
                { en: "Plan or invoice", de: "Plan oder Rechnung" },
                { en: "My data", de: "Meine Daten" },
                { en: "Something else", de: "Etwas anderes" },
              ],
            },
          ]}
          message={{ label: { en: "Your message", de: "Deine Nachricht" }, placeholder: { en: "What did you do, what happened, what did you expect?", de: "Was hast du gemacht, was ist passiert, was hast du erwartet?" } }}
          button={{ en: "Send", de: "Absenden" }}
        />
      </section>
    </>
  )
}
