"use client"

/** Everything that changes, once more. */
import type { Dispatch, RefObject, SetStateAction } from "react"
import { settingOf } from "@/lib/settings/catalog"
import { useText } from "@/lib/ui-language"
import { ChangeWords } from "../settings-entry"
import type { Shown } from "@/lib/settings/store"
import type { Page } from "./words"

export const SettingsReview = ({ review, drafts, page, values, nameOf, busy, apply, setReviewing }: {
  review: RefObject<HTMLElement | null>
  drafts: { draft?: Shown | undefined; draftBy?: string | null | undefined; key: string; now: Shown }[]
  page: Page
  values: Map<string, { draft?: Shown | undefined; draftBy?: string | null | undefined; key: string; now: Shown }>
  nameOf: (key: string) => string
  busy: boolean
  apply: () => Promise<undefined>
  setReviewing: Dispatch<SetStateAction<boolean>>
}) => {
  const text = useText()

  return (
    <section ref={review} tabIndex={-1} aria-label={text({ en: "Overview of the changes", de: "Übersicht der Änderungen" })} className="mb-8 border-l-2 border-primary pl-5 outline-none">
      <h2 className="font-sans text-xl font-semibold tracking-normal">{text({ en: "This will change", de: "Das ändert sich" })}</h2>
      <ul className="mt-3 space-y-3">
        {drafts.map((state) => {
          const entry = settingOf(state.key)!
          return (
            <li key={state.key} className="break-words">
              <p className="font-medium">{text(entry.name)}{entry.restart && <span className="font-normal text-foreground/60"> · {text({ en: "after a restart", de: "nach einem Neustart" })}</span>}</p>
              <p><ChangeWords entry={entry} before={state.now} after={state.draft!} />{state.draftBy && <span className="text-foreground/60"> · {state.draftBy}</span>}</p>
              {page.renew.includes(state.key) && <p className="text-amber-300">{text({ en: "Has to be entered again.", de: "Muss neu eingegeben werden." })}</p>}
            </li>
          )
        })}
      </ul>
      {page.renew.filter((key) => !values.get(key)?.draft).map((key) => <p key={key} className="mt-3 text-amber-300">{text({ en: `${nameOf(key)} has to be entered again, because its address changes.`, de: `${nameOf(key)} muss neu eingegeben werden, weil sich die Adresse dazu ändert.` })}</p>)}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button type="button" disabled={busy || page.renew.length > 0} onClick={() => void apply()} className="btn btn-flow disabled:opacity-50">{text({ en: "Apply", de: "Übernehmen" })}</button>
        <button type="button" onClick={() => setReviewing(false)} className="btn btn-line">{text({ en: "Back", de: "Zurück" })}</button>
      </div>
    </section>
  )
}
