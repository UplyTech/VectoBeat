"use client"

import { useState } from "react"
import { useText } from "@/lib/ui-language"
import { AreaHeader, Choices } from "../parts"
import { Suggestions, type Tab } from "./translations/suggestions"
import { People } from "./translations/people"
import { Languages } from "./translations/languages"

export function TranslationsTool({ mayChange }: { mayChange: boolean }) {
  const text = useText()
  const [tab, setTab] = useState<Tab>("waiting")
  return (
    <>
      <AreaHeader area="translations" actions={<a href="/translate" className="btn btn-line">{text({ en: "Page for volunteers", de: "Seite für Freiwillige" })}</a>} />
      <div className="mb-5">
        <Choices label={text({ en: "What to show", de: "Was zu sehen ist" })} value={tab} onChange={setTab} options={[
          { value: "waiting", label: text({ en: "To check", de: "Zu prüfen" }) },
          { value: "draft", label: text({ en: "Drafts", de: "Entwürfe" }) },
          { value: "accepted", label: text({ en: "Accepted", de: "Angenommen" }) },
          { value: "people", label: text({ en: "Translators", de: "Übersetzer" }) },
          { value: "languages", label: text({ en: "Languages", de: "Sprachen" }) },
        ]} />
      </div>
      {tab === "people" ? <People mayChange={mayChange} /> : tab === "languages" ? <Languages mayChange={mayChange} /> : <Suggestions key={tab} state={tab} mayChange={mayChange} />}
    </>
  )
}
