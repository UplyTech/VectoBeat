"use client"

import Link from "next/link"
import { ErrorNumber, useErrorNumber } from "@/components/trouble/error-number"
import { Trouble } from "@/components/trouble/trouble"
import { useText } from "@/lib/ui-language"

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const text = useText()
  const id = useErrorNumber(error, "Section error")
  return (
    <Trouble
      title={text({ en: "The tape got tangled.", de: "Bandsalat." })}
      actions={
        <>
          <button type="button" onClick={() => reset()} className="btn btn-lg btn-flow">{text({ en: "Try again", de: "Noch einmal versuchen" })}</button>
          <Link href={{ pathname: "/support-desk", query: { incident: id } }} className="btn btn-lg btn-line">{text({ en: "Write to support", de: "Support schreiben" })}</Link>
        </>
      }
    >
      <p>{text({ en: "This page did not load, and that is our fault. The pencil for winding it back is on its way.", de: "Diese Seite hat nicht geladen, und das liegt an uns. Der Bleistift zum Zurückspulen ist unterwegs." })}</p>
      <p>{text({ en: "Try again. If it stays like this, send us the number.", de: "Versuch es noch einmal. Bleibt es dabei, schick uns die Nummer." })}</p>
      <ErrorNumber id={id} />
    </Trouble>
  )
}
