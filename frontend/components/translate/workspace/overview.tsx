"use client"

/** Languages and how far they are. */
import { Eye } from "lucide-react"
import { Block, ViewHeader } from "@/components/panel/ui"
import type { Reward } from "@/lib/community/translators"
import { isUiLanguage } from "@/lib/i18n/languages"
import { ONLINE_FROM } from "@/lib/i18n/share"
import type { Progress } from "@/lib/translations"
import { useLocale, useSetUiLanguage, useText } from "@/lib/ui-language"
import { AREA_ORDER, AREA_WORDS, percentOf } from "../area-words"
import { NameSwitch } from "../desk"
import type { Server } from "./types"
import { Rewards } from "./rewards"

export function Overview({ language, reward, servers, named, onNamed, onOpen }: { language: Progress; reward: Reward; servers: Server[]; named: boolean; onNamed: (_named: boolean) => void; onOpen: (_view: string) => void }) {
  const text = useText()
  const locale = useLocale()
  const setUiLanguage = useSetUiLanguage()
  const goal = Math.ceil(language.total * ONLINE_FROM)
  const number = (value: number) => value.toLocaleString(locale)
  const preview = () => {
    if (isUiLanguage(language.code)) setUiLanguage(language.code)
  }
  return (
    <>
      <ViewHeader
        title={language.name}
        intro={
          language.online
            ? text({ en: "This language is online. Everybody can choose it, and what you improve is visible as soon as we have checked it.", de: "Diese Sprache ist online. Jeder kann sie auswählen, und was du verbesserst, ist zu sehen, sobald wir es geprüft haben." })
            : text({ en: `Still ${number(Math.max(0, goal - language.done))} checked texts until everybody can choose this language.`, de: `Noch ${number(Math.max(0, goal - language.done))} geprüfte Texte, dann kann jeder diese Sprache auswählen.` })
        }
      />
      <div className="space-y-5">
        <Block title={text({ en: "How far it is", de: "Wie weit sie ist" })} note={text({ en: "Only what our team has checked counts here.", de: "Hier zählt nur, was unser Team geprüft hat." })}>
          <ul>
            {AREA_ORDER.map((id) => {
              const { Icon, label } = AREA_WORDS[id]
              const count = language.areas[id]
              return (
                <li key={id} className="border-t border-border/70 first:border-t-0">
                  <button type="button" onClick={() => onOpen(id)} className="group grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 py-3 text-left sm:grid-cols-[12rem_minmax(0,1fr)_9rem]">
                    <span className="flex items-center gap-3 font-semibold group-hover:text-primary"><Icon aria-hidden size={19} className="shrink-0 text-foreground/60" />{text(label)}</span>
                    <span aria-hidden className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-foreground/12 sm:col-span-1 sm:row-start-auto"><span className="block h-full rounded-full bg-primary" style={{ width: `${percentOf(count)}%` }} /></span>
                    <span className="text-right tabular-nums text-foreground/70">{text({ en: `${number(count.done)} of ${number(count.total)}`, de: `${number(count.done)} von ${number(count.total)}` })}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Block>
        {!language.online && (
          <Block title={text({ en: "See it before the others", de: "Sieh sie vor allen anderen" })}>
            <p className="max-w-[60ch] text-foreground/75">{text({ en: "Switches the whole website to this language, only for you. What is missing stands there in English. The language menu brings you back.", de: "Stellt die ganze Website auf diese Sprache um, nur für dich. Was fehlt, steht auf Englisch da. Über die Sprachauswahl kommst du zurück." })}</p>
            <button type="button" onClick={preview} className="btn btn-line mt-4"><Eye aria-hidden size={18} /> {text({ en: `Website in ${language.name}`, de: `Website auf ${language.name}` })}</button>
          </Block>
        )}
        <Rewards reward={reward} servers={servers} />
        <Block title={text({ en: "Your name", de: "Dein Name" })}><NameSwitch key={String(named)} start={named} onChange={onNamed} /></Block>
      </div>
    </>
  )
}
