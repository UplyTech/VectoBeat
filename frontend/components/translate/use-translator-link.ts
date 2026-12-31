"use client"

import { useEffect, useState } from "react"
import { Languages, type LucideIcon } from "lucide-react"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { useText } from "@/lib/ui-language"

/** The way to the own area in the menu, only for people who translate with us. `ready` waits for the sign-in. */
export function useTranslatorLink(ready: boolean): Array<{ href: string; label: string; Icon: LucideIcon }> {
  const text = useText()
  const ask = usePanelRequest()
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!ready) return
    let gone = false
    ask<{ languages: string[] }>("/api/translate/me").then((answer) => !gone && setOn(answer.languages.length > 0), () => undefined)
    return () => {
      gone = true
    }
  }, [ask, ready])
  return on ? [{ href: "/control-panel/translate", label: text({ en: "Translate", de: "Übersetzen" }), Icon: Languages }] : []
}
