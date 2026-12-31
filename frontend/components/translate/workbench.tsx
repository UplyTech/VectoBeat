"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import type { OwnEntry } from "@/lib/community/translators"
import { ONLINE_FROM } from "@/lib/i18n/share"
import type { Progress } from "@/lib/translations"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { percentOf } from "./area-words"
import { Desk, NameSwitch } from "./desk"
import { TranslatorForm } from "./sign-up"

type Code = Progress["code"]

export function Workbench({ languages, start, signedIn, named: startNamed, entries }: { languages: Progress[]; start: Code | null; signedIn: boolean; named: boolean; entries: OwnEntry[] }) {
  const text = useText()
  const locale = useLocale()
  const [chosen, setChosen] = useState<Code | null>(start)
  const [named, setNamed] = useState(startNamed)
  const bench = useRef<HTMLElement>(null)
  const choose = (code: Code) => {
    setChosen(code)
    window.history.replaceState(null, "", `?language=${code}`)
    requestAnimationFrame(() => bench.current?.scrollIntoView({ block: "start", behavior: "smooth" }))
  }
  const language = languages.find((entry) => entry.code === chosen)
  const share = Math.round(ONLINE_FROM * 100)
  return (
    <>
      <section className="wrap pb-16">
        <h2 className="text-3xl font-extrabold">{text({ en: "Which language do you speak?", de: "Welche Sprache sprichst du?" })}</h2>
        <p className="mt-3 max-w-[60ch] text-lg text-foreground/75">{text({ en: `As soon as ${share}% of a language is translated and checked by us, everybody can choose it. Until then the rest stays English.`, de: `Sobald ${share} % einer Sprache übersetzt und von uns geprüft sind, kann sie jeder auswählen. Was dann noch fehlt, steht auf Englisch da.` })}</p>
        <ul className="mt-5">
          {languages.map((entry) => (
            <li key={entry.code} className="border-t border-border last:border-b">
              <button type="button" lang={entry.code} aria-pressed={entry.code === chosen} onClick={() => choose(entry.code)} className="group grid min-h-16 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 py-3 text-left sm:grid-cols-[11rem_minmax(0,1fr)_9rem]">
                <span className={cn("text-xl font-semibold group-hover:text-primary", entry.code === chosen && "text-primary")}>{entry.name}</span>
                <span aria-hidden className="relative col-span-2 row-start-2 mt-2 h-1.5 rounded-full bg-foreground/12 sm:col-span-1 sm:row-start-auto sm:mt-0">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${percentOf(entry)}%` }} />
                  {!entry.online && <span className="absolute -inset-y-1 w-0.5 bg-foreground/50" style={{ left: `${share}%` }} />}
                </span>
                <span lang={locale} className="text-right tabular-nums text-foreground/70">{entry.done >= entry.total ? text({ en: "complete", de: "vollständig" }) : text({ en: `${percentOf(entry)}% done`, de: `${percentOf(entry)} % fertig` })}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section ref={bench} className="wrap scroll-mt-24 pb-20" aria-live="polite">
        {language &&
          (signedIn ? (
            <div className="panel p-5 sm:p-10">
              <Desk key={language.code} language={language} named={named} />
              <div className="mt-6 border-t border-border pt-6"><NameSwitch key={String(named)} start={named} onChange={setNamed} /></div>
            </div>
          ) : (
            <SignIn next={`/translate?language=${language.code}`} title={text({ en: "One step before the first sentence", de: "Ein Schritt vor dem ersten Satz" })} />
          ))}
      </section>
      <section id="join" className="wrap scroll-mt-24 pb-20">
        <h2 className="text-3xl font-extrabold">{text({ en: "Become a translator", de: "Übersetzer werden" })}</h2>
        <p className="mt-3 max-w-[60ch] text-lg text-foreground/75">{text({ en: "Would you like to do more than a sentence now and then? Translators get their own area in the Control Panel, with every open text sorted by pages, what became of their suggestions, and a preview of the language before anybody else.", de: "Möchtest du mehr machen als ab und zu einen Satz? Übersetzer bekommen einen eigenen Bereich im Control Panel: alle offenen Texte nach Seiten sortiert, was aus den eigenen Vorschlägen geworden ist, und die Sprache in der Vorschau, bevor sie jemand anderes sieht." })}</p>
        <p className="mt-3 max-w-[60ch] text-lg text-foreground/75">{text({ en: "As a thank-you there is a badge with points, a role on our Discord server and days of Pro for your server.", de: "Als Dankeschön gibt es ein Abzeichen mit Punkten, eine Rolle auf unserem Discord-Server und Pro-Tage für deinen Server." })}</p>
        <div className="mt-8">
          {signedIn ? <TranslatorForm languages={languages} entries={entries} start={chosen} named={named} /> : <SignIn next="/translate#join" title={text({ en: "Sign in first", de: "Melde dich zuerst an" })} />}
        </div>
      </section>
    </>
  )
}

function SignIn({ next, title }: { next: string; title: string }) {
  const text = useText()
  return (
    <div className="panel p-6 sm:p-10">
      <h3 className="text-3xl font-extrabold">{title}</h3>
      <p className="mt-3 max-w-[54ch] text-lg text-foreground/75">{text({ en: "Sign in with Discord, so that we know which suggestions belong together. Your name appears nowhere unless you want it to.", de: "Melde dich mit Discord an, damit wir wissen, welche Vorschläge zusammengehören. Dein Name steht nirgends, außer du willst es." })}</p>
      <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn btn-flow mt-6">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>
    </div>
  )
}
