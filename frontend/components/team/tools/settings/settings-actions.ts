/** What the buttons do. */
import type { Dispatch, SetStateAction } from "react"
import type { Words } from "@/lib/i18n/translate"
import type { SettingArea } from "@/lib/settings/catalog"
import type { Probe } from "@/lib/settings/probes"
import type { SettingsAnswer } from "@/lib/settings/service"
import { PATH, type Page } from "./words"

export const settingsActions = ({ send, setData, setReviewing, act, page, load, setResults, say, text, area }: {
  send: <R>(path: string, method: "GET" | "POST" | "PATCH" | "DELETE", fields?: Record<string, unknown>) => Promise<R | null>
  setData: Dispatch<SetStateAction<SettingsAnswer | null>>
  setReviewing: Dispatch<SetStateAction<boolean>>
  act: <R>(action: string, fields: Record<string, unknown>) => Promise<R | null>
  page: Page | null
  load: () => Promise<void>
  setResults: Dispatch<SetStateAction<{ area: SettingArea; list: Probe[]; } | null>>
  say: (message: string, undo?: () => unknown) => void
  text: <T>(value: Words<T>) => T
  area: SettingArea
}) => {
  const change = async (key: string, value: string | null) => {
    const answer = await send<SettingsAnswer>(PATH, "PATCH", { changes: [{ key, value }] })
    if (answer) setData(answer)
    return Boolean(answer)
  }
  const drop = async (key?: string) => {
    const answer = await send<SettingsAnswer>(PATH, "DELETE", key ? { key } : {})
    if (!answer) return
    setData(answer)
    setReviewing(false)
  }
  const apply = async () => {
    const answer = await act<{ count: number }>("apply", { stamp: page?.stamp })
    if (!answer) return void load()
    setReviewing(false)
    setResults(null)
    say(answer.count === 1 ? text({ en: "1 change counts now", de: "1 Änderung gilt jetzt" }) : text({ en: `${answer.count} changes count now`, de: `${answer.count} Änderungen gelten jetzt` }))
    await load()
  }
  const undo = async (version: number) => {
    if (!(await act("undo", { version }))) return
    await load()
    setReviewing(true)
  }
  const test = async () => {
    setResults(null)
    const answer = await act<{ results: Probe[] }>("test", { area })
    if (answer) setResults({ area, list: answer.results })
  }

  return { apply, undo, test, change, drop }
}
