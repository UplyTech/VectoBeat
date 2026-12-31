"use client"

import { useEffect } from "react"
import { Trouble } from "./trouble"
import { useText } from "@/lib/ui-language"

export function OfflinePage() {
  const text = useText()
  // The address in the browser is still the page somebody wanted, so loading it again leads there.
  useEffect(() => {
    const again = () => window.location.pathname !== "/offline" && window.location.reload()
    window.addEventListener("online", again)
    return () => window.removeEventListener("online", again)
  }, [])
  return (
    <Trouble
      mood="sleep"
      title={text({ en: "Quiet on the line.", de: "Funkstille." })}
      actions={<button type="button" onClick={() => window.location.reload()} className="btn btn-lg btn-flow">{text({ en: "Try again", de: "Noch einmal versuchen" })}</button>}
    >
      <p>{text({ en: "Your device has no internet right now. The skull is using the time.", de: "Dein Gerät hat gerade kein Internet. Der Totenkopf nutzt die Zeit." })}</p>
      <p>{text({ en: "Check Wi-Fi or mobile data. As soon as you are back, this page loads by itself. Music in Discord does not depend on this page.", de: "Schau nach WLAN oder mobilen Daten. Sobald du wieder drin bist, lädt die Seite von selbst. Die Musik in Discord hängt nicht an dieser Seite." })}</p>
    </Trouble>
  )
}
