/** Changes in words. */
import { useCallback } from "react"
import { ago } from "../when"
import { useLocale, useText } from "@/lib/ui-language"
import type { Change } from "./types"

/** "Mila hat vor 12 Minuten 3 Lieder hinzugefügt" */
export function useChangeText() {
  const text = useText()
  const locale = useLocale()
  return useCallback(
    (change: Change, short = false) => {
      const who = change.name ?? text({ en: "Somebody", de: "Jemand" })
      const when = ago(change.at, locale)
      if (short) return text({ en: `Changed by ${who} ${when}`, de: `${who} hat ${when} etwas geändert` })
      const songs = change.count === 1 && change.title ? text({ en: `“${change.title}”`, de: `„${change.title}“` }) : text({ en: `${change.count} songs`, de: `${change.count} Lieder` })
      const done: Record<Change["what"], { en: string; de: string }> = {
        created: { en: `${who} created it ${when}.`, de: `${who} hat sie ${when} angelegt.` },
        added: { en: `${who} added ${songs} ${when}.`, de: `${who} hat ${when} ${songs} hinzugefügt.` },
        removed: { en: `${who} removed ${songs} ${when}.`, de: `${who} hat ${when} ${songs} entfernt.` },
        moved: { en: `${who} moved ${songs} ${when}.`, de: `${who} hat ${when} ${songs} verschoben.` },
        renamed: { en: `${who} renamed it ${when}. It was called “${change.title}”.`, de: `${who} hat sie ${when} umbenannt. Vorher hieß sie „${change.title}“.` },
        imported: { en: `${who} took it over ${when}.`, de: `${who} hat sie ${when} übernommen.` },
        evening: { en: `${who} made it from an evening ${when}.`, de: `${who} hat sie ${when} aus einem Abend gemacht.` },
        restored: { en: `${who} brought ${change.count} songs back ${when}.`, de: `${who} hat ${when} ${change.count} Lieder zurückgeholt.` },
      }
      return text(done[change.what] ?? done.created)
    },
    [text, locale],
  )
}
