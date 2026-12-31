"use client"

import { useCallback, useEffect, useState } from "react"
import { Block } from "@/components/panel/ui"
import { codeOf } from "@/components/panel/use-music"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import type { LinkState } from "@/lib/uplytech/account"
import { useLocale, useText } from "@/lib/ui-language"

const PATH = "/api/account/uplytech"

/** Connects the UplyTech account for whoever wants to. Shows nothing while the connection is off. */
export function UplytechAccount() {
  const text = useText()
  const locale = useLocale()
  const ask = usePanelRequest()
  const [state, setState] = useState<LinkState | null>(null)
  const [note, setNote] = useState<{ message: string; failed?: boolean; signUp?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => ask<LinkState>(PATH, {}).then(setState).catch(() => undefined), [ask])
  useEffect(() => void load(), [load])

  const run = async (step: "connect" | "disconnect") => {
    setBusy(true)
    try {
      setState(await ask<LinkState>(PATH, { method: "POST", data: { step } }))
      setNote({ message: step === "connect" ? text({ en: "Your UplyTech account is connected.", de: "Dein UplyTech-Konto ist verbunden." }) : text({ en: "The connection is gone.", de: "Die Verbindung ist getrennt." }) })
    } catch (error) {
      const missing = codeOf(error) === "no_account"
      setNote({
        failed: true,
        signUp: missing,
        message: missing
          ? text({ en: "We found no UplyTech account for your Discord account. Sign in there once with Discord, then try again here.", de: "Zu deinem Discord-Konto haben wir kein UplyTech-Konto gefunden. Melde dich dort einmal mit Discord an und versuch es hier noch einmal." })
          : text({ en: "That did not work. Please try again later.", de: "Das hat nicht geklappt. Bitte versuch es später noch einmal." }),
      })
    }
    setBusy(false)
  }

  if (!state?.offered) return null
  const { account, accountUrl } = state
  return (
    <Block title={text({ en: "Your UplyTech account", de: "Dein UplyTech-Konto" })} note={text({ en: "VectoBeat belongs to UplyTech. If you connect the two, our support finds both accounts more easily. You do not have to, and your sign-in stays as it is.", de: "VectoBeat gehört zu UplyTech. Verbindest du beide, findet unser Support deine Konten leichter. Du musst das nicht, und deine Anmeldung bleibt, wie sie ist." })}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 basis-48">
          <span className="block break-words font-semibold">{account ? account.name : text({ en: "Not connected", de: "Nicht verbunden" })}</span>
          <span className="text-foreground/65">
            {account
              ? text({ en: `Connected since ${new Date(account.since).toLocaleDateString(locale, { dateStyle: "long" })}`, de: `Verbunden seit ${new Date(account.since).toLocaleDateString(locale, { dateStyle: "long" })}` })
              : text({ en: "When you connect, we ask UplyTech with your Discord ID and store the number and name of your account there.", de: "Beim Verbinden fragen wir UplyTech mit deiner Discord-ID und speichern Nummer und Namen deines Kontos dort." })}
          </span>
        </p>
        {account ? (
          <button type="button" disabled={busy} onClick={() => void run("disconnect")} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400 disabled:opacity-50">{text({ en: "Disconnect", de: "Trennen" })}</button>
        ) : (
          <button type="button" disabled={busy} onClick={() => void run("connect")} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Connect", de: "Verbinden" })}</button>
        )}
      </div>
      <p role="status" className={note ? `mt-3 ${note.failed ? "text-amber-300" : "text-emerald-400"}` : "sr-only"}>
        {note?.message}
        {note?.signUp && accountUrl && <> <a href={accountUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">{text({ en: "To UplyTech", de: "Zu UplyTech" })}</a></>}
      </p>
    </Block>
  )
}
