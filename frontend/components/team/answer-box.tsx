"use client"

import { useId, useState } from "react"
import { fillSnippet, SNIPPETS } from "@/lib/team/snippets"
import { useText } from "@/lib/ui-language"

type Language = "de" | "en"

/** Writing to a customer: free text, ready-made answers in German or English, and what happens to the ticket afterwards. */
export function AnswerBox({ name, me, language, busy, onSend }: { name: string; me: string; language: Language; busy: boolean; onSend: (_text: string, _status: string) => Promise<boolean> }) {
  const text = useText()
  const id = useId()
  const [draft, setDraft] = useState("")
  const [speech, setSpeech] = useState<Language>(language)
  const send = async (status: string) => {
    if (await onSend(draft, status)) setDraft("")
  }
  const insert = (snippetId: string) => {
    const snippet = SNIPPETS.find((entry) => entry.id === snippetId)
    if (!snippet) return
    const body = fillSnippet(snippet.body[speech], name, me)
    setDraft((before) => (before.trim() ? `${before.trimEnd()}\n\n${body}` : body))
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void send("")
      }}
    >
      <label htmlFor={id} className="text-lg font-semibold">{text({ en: `Answer to ${name}`, de: `Antwort an ${name}` })}</label>
      <div className="mt-3 flex flex-wrap gap-3">
        <select aria-label={text({ en: "Ready-made answer", de: "Textbaustein" })} value="" onChange={(event) => insert(event.target.value)} className="field w-auto min-w-0 max-w-full flex-1 basis-56">
          <option value="">{text({ en: "Insert a ready-made answer", de: "Textbaustein einfügen" })}</option>
          {SNIPPETS.map((snippet) => <option key={snippet.id} value={snippet.id}>{text(snippet.title)}</option>)}
        </select>
        <select aria-label={text({ en: "Language of the ready-made answers", de: "Sprache der Textbausteine" })} value={speech} onChange={(event) => setSpeech(event.target.value as Language)} className="field w-auto">
          <option value="de">Deutsch</option>
          <option value="en">English</option>
        </select>
      </div>
      <textarea id={id} value={draft} onChange={(event) => setDraft(event.target.value)} rows={8} maxLength={10_000} className="field mt-3 resize-y" />
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="submit" disabled={busy || !draft.trim()} className="btn btn-flow disabled:opacity-50">{text({ en: "Send", de: "Senden" })}</button>
        <button type="button" onClick={() => void send("resolved")} disabled={busy || !draft.trim()} className="btn btn-line disabled:opacity-50">{text({ en: "Send and mark as solved", de: "Senden und als gelöst markieren" })}</button>
      </div>
    </form>
  )
}
