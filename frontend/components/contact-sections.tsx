"use client"

import { useEffect, useState, type ReactNode } from "react"
import { InquiryForm } from "@/components/forms/inquiry-form"
import { SUPPORT_EMAIL } from "@/lib/legal/company"
import { DISCORD_SERVER_URL, REPOSITORY_URL } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"

/** Ways to reach the team, what is answered first, and a form without sign-in. Part of the support page. */
export function ContactSections({ desk }: { desk: ReactNode }) {
  const text = useText()
  const [open, setOpen] = useState(false)

  // Links such as /support-desk?category=… lead straight to the ticket form.
  useEffect(() => {
    if (window.location.search.length > 1 || window.location.hash === "#ticket") setOpen(true)
  }, [])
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
      <section className="wrap">
        <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Three ways to us", de: "Drei Wege zu uns" })}</h2>
        <div className="mt-8 grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
          <a href={DISCORD_SERVER_URL} target="_blank" rel="noopener noreferrer" className="group flex min-h-60 flex-col justify-between rounded-2xl bg-[#5865f2] p-7 text-white">
            <span className="font-display text-4xl font-extrabold">Discord</span>
            <span className="text-lg">{text({ en: "The quickest way. Other server owners read along and often know the answer.", de: "Der schnellste Weg. Andere Serverbesitzer lesen mit und wissen oft die Antwort." })}</span>
          </a>
          <a href="#write" className="flex min-h-60 flex-col justify-between rounded-2xl border border-border bg-card p-7 hover:border-primary">
            <span className="font-display text-4xl font-extrabold">{text({ en: "Mail", de: "Mail" })}</span>
            <span className="text-lg text-foreground/75">{text({ en: "For invoices, attachments and everything personal. No account needed.", de: "Für Rechnungen, Anhänge und alles Persönliche. Ohne Konto." })}</span>
          </a>
          <button type="button" aria-expanded={open} aria-controls="ticket" onClick={() => setOpen(!open)} className="flex min-h-60 flex-col justify-between rounded-2xl border border-border bg-card p-7 text-left hover:border-primary">
            <span className="font-display text-4xl font-extrabold">{text({ en: "Ticket", de: "Ticket" })}</span>
            <span className="text-lg text-foreground/75">{text({ en: "For longer cases you want to follow. You sign in with Discord.", de: "Für längere Fälle, die du verfolgen willst. Du meldest dich mit Discord an." })}</span>
          </button>
        </div>
        <div id="ticket" className="scroll-mt-20">{open && <div className="mt-8">{desk}</div>}</div>
        <p className="mt-6 text-lg text-foreground/70">
          {text({ en: "Found a bug you can describe? ", de: "Du kannst einen Fehler genau beschreiben? " })}
          <a href={`${REPOSITORY_URL}/issues`} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">{text({ en: "Then report it on GitHub.", de: "Dann melde ihn auf GitHub." })}</a>
        </p>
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
          <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Write us a mail", de: "Schreib uns eine Mail" })}</h2>
          <p className="mt-4 text-lg text-foreground/70">{text({ en: "Use the form, or write directly to ", de: "Mit dem Formular, oder direkt an " })}<a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary underline underline-offset-4">{SUPPORT_EMAIL}</a>.</p>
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
