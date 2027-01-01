"use client"

/** The question for the code. */
import type { FormEvent } from "react"
import Link from "next/link"
import { useText } from "@/lib/ui-language"
import { Heading, Labelled } from "@/components/team/parts"
import type { Gate } from "./words"

/** Asks for the code of the authenticator app before anything is shown. */
export function Door({ gate, busy, onCode }: { gate: Gate; busy: boolean; onCode: (_code: string) => Promise<void> }) {
  const text = useText()
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    await onCode(String(new FormData(form).get("code") ?? "").replace(/\s/g, ""))
    form.reset()
  }
  if (gate === "two_factor_setup")
    return (
      <section className="max-w-[64ch]">
        <Heading>{text({ en: "First set up two-factor sign-in", de: "Richte zuerst die Zwei-Faktor-Anmeldung ein" })}</Heading>
        <p className="text-foreground/75">{text({ en: "The passwords of VectoBeat are kept here. That is why this page only opens with a code from an app on your phone. You switch it on in your account, it takes two minutes.", de: "Hier liegen die Zugänge von VectoBeat. Deshalb öffnet sich diese Seite nur mit einem Code aus einer App auf deinem Handy. Einschalten kannst du das in deinem Konto, es dauert zwei Minuten." })}</p>
        <Link href="/account?tab=security" className="btn btn-flow mt-5">{text({ en: "Set up in the account", de: "Im Konto einrichten" })}</Link>
      </section>
    )
  return (
    <form onSubmit={(event) => void submit(event)} className="grid max-w-md gap-5">
      <p className="text-foreground/75">{text({ en: "Please enter the code from your authenticator app. The settings then stay open for ten minutes.", de: "Bitte gib den Code aus deiner Authenticator-App ein. Danach bleiben die Einstellungen zehn Minuten offen." })}</p>
      <Labelled label={text({ en: "Code", de: "Code" })}><input name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} className="field font-mono text-lg tracking-[0.3em]" /></Labelled>
      <button type="submit" disabled={busy} className="btn btn-flow justify-self-start disabled:opacity-50">{busy ? text({ en: "Checking …", de: "Wird geprüft …" }) : text({ en: "Open the settings", de: "Einstellungen öffnen" })}</button>
    </form>
  )
}
