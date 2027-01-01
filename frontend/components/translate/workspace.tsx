"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, LayoutDashboard, MessageSquareText, Settings } from "lucide-react"
import { PanelShell } from "@/components/panel/shell"
import { Block, ViewHeader } from "@/components/panel/ui"
import type { Reward } from "@/lib/community/translators"
import type { Progress } from "@/lib/translations"
import { useText } from "@/lib/ui-language"
import { AREA_ORDER, AREA_WORDS } from "./area-words"
import { Desk } from "./desk"
import type { Server, View } from "./workspace/types"
import { Overview } from "./workspace/overview"
import { Mine } from "./workspace/mine"

/** The own area of translators: every open text of their languages by part, their suggestions, and what they get for it. */
export function Workspace({ languages, start, reward, named: startNamed, servers, person }: { languages: Progress[]; start: string | null; reward: Reward; named: boolean; servers: Server[]; person: { name: string; avatarUrl: string | null } }) {
  const text = useText()
  const router = useRouter()
  const [code, setCode] = useState<string>(languages.find((entry) => entry.code === start)?.code ?? languages[0].code)
  const [view, setView] = useState<View>("overview")
  const [named, setNamed] = useState(startNamed)
  const language = languages.find((entry) => entry.code === code) ?? languages[0]
  const choose = (next: string) => {
    setCode(next)
    window.history.replaceState(null, "", `?language=${next}`)
  }
  const open = (next: string) => {
    setView(next as View)
    // The numbers have changed while suggestions were sent.
    if (next === "overview") router.refresh()
    window.scrollTo({ top: 0 })
  }
  const area = AREA_ORDER.find((id) => id === view)

  return (
    <PanelShell
      place={text({ en: "Translating", de: "Übersetzen" })}
      contentId="translate-content"
      groups={[
        { label: text({ en: "Translate", de: "Übersetzen" }), items: [{ id: "overview", label: text({ en: "Overview", de: "Übersicht" }), Icon: LayoutDashboard }, { id: "mine", label: text({ en: "Your suggestions", de: "Deine Vorschläge" }), Icon: MessageSquareText }] },
        { label: text({ en: "Texts", de: "Texte" }), items: AREA_ORDER.map((id) => ({ id, label: text(AREA_WORDS[id].label), Icon: AREA_WORDS[id].Icon })) },
      ]}
      active={view}
      onSelect={open}
      user={person}
      links={[{ href: "/account", label: text({ en: "Account", de: "Konto" }), Icon: Settings }]}
      top={(collapsed) => (
        <Link href="/control-panel" title={text({ en: "Back to your servers", de: "Zurück zu deinen Servern" })} className="flex min-h-14 items-center gap-3 rounded-xl bg-foreground/6 px-3.5 hover:bg-foreground/10">
          <ArrowLeft aria-hidden size={18} className="shrink-0 text-foreground/65" />
          <span className={collapsed ? "sr-only" : "truncate font-semibold"}>{text({ en: "Your servers", de: "Deine Server" })}</span>
        </Link>
      )}
    >
      {languages.length > 1 && (
        <label className="mb-6 flex flex-wrap items-center gap-3 font-medium">
          {text({ en: "Language", de: "Sprache" })}
          <select value={language.code} onChange={(event) => choose(event.target.value)} className="field w-auto">{languages.map((entry) => <option key={entry.code} value={entry.code} lang={entry.code}>{entry.name}</option>)}</select>
        </label>
      )}
      {view === "overview" && <Overview language={language} reward={reward} servers={servers} named={named} onNamed={setNamed} onOpen={open} />}
      {view === "mine" && <Mine key={language.code} language={language} />}
      {area && (
        <>
          <ViewHeader title={text(AREA_WORDS[area].label)} intro={text(AREA_WORDS[area].intro)} />
          <Block><Desk key={`${language.code} ${area}`} language={{ ...language, ...language.areas[area] }} area={area} named={named} /></Block>
        </>
      )}
    </PanelShell>
  )
}
