"use client"

import "./globals.css"
import { ErrorNumber, useErrorNumber } from "@/components/trouble/error-number"
import { Trouble } from "@/components/trouble/trouble"
import { useText, useUiLanguage } from "@/lib/ui-language"

/** Takes the place of the whole page, also of its frame. The language comes from the browser then. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const text = useText()
  const language = useUiLanguage()
  const id = useErrorNumber(error, "Global UI failure")
  return (
    <html lang={language}>
      <body className="font-sans antialiased">
        <Trouble
          title={text({ en: "The power is out.", de: "Sicherung raus." })}
          actions={
            <>
              <button type="button" onClick={() => reset()} className="btn btn-lg btn-flow">{text({ en: "Switch it back on", de: "Wieder reindrehen" })}</button>
              <a href={`mailto:support@uplytech.de?subject=${encodeURIComponent(id)}`} className="btn btn-lg btn-line">support@uplytech.de</a>
            </>
          }
        >
          <p>{text({ en: "The whole page has stopped, not just a part of it. Music in Discord plays on.", de: "Die ganze Seite ist stehen geblieben, nicht nur ein Teil. In Discord läuft die Musik weiter." })}</p>
          <p>{text({ en: "Load it again. If that does not help, send us the number by mail.", de: "Lade sie neu. Hilft das nicht, schick uns die Nummer per Mail." })}</p>
          <ErrorNumber id={id} />
        </Trouble>
      </body>
    </html>
  )
}
