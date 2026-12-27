"use client"

import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react"
import { BellRing, Check } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiClient } from "@/lib/api-client"
import { legalHref, useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type State = "off" | "on" | "mail_sent"
type Value = { state: State; busy: boolean; ask: () => void; stop: () => void; problem: string | null }
const NoticeContext = createContext<Value>({ state: "off", busy: false, ask: () => undefined, stop: () => undefined, problem: null })

const signedIn = () => {
  try {
    return { discordId: window.localStorage.getItem("discord_user_id"), token: window.localStorage.getItem("discord_token") }
  } catch {
    return { discordId: null, token: null }
  }
}

/** One entry for all plan cards of a page. Signed-in people need one click, everybody else types an address. */
export function PlanNoticeProvider({ children }: { children: ReactNode }) {
  const text = useText()
  const language = useUiLanguage()
  const [state, setState] = useState<State>("off")
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState("")

  const call = useCallback(<R,>(method: "GET" | "POST" | "DELETE", body: Record<string, string> = {}) => {
    const { token } = signedIn()
    const path = method === "GET" ? `/api/plan-notice?${new URLSearchParams(body)}` : "/api/plan-notice"
    return apiClient<R>(path, { method, cache: "no-store", credentials: "include", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(method === "GET" ? {} : { body: JSON.stringify(body) }) })
  }, [])
  useEffect(() => {
    const { discordId } = signedIn()
    if (discordId) call<{ on: boolean }>("GET", { discordId }).then((answer) => answer.on && setState("on")).catch(() => undefined)
  }, [call])

  const failed = text({ en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." })
  const ask = async () => {
    const { discordId } = signedIn()
    setProblem(null)
    if (!discordId) return setOpen(true)
    setBusy(true)
    // Without an address in the account, or after the sign-in has run out, the form asks for one.
    const answer = await call<{ status: string }>("POST", { discordId }).catch(() => null)
    setBusy(false)
    if (answer?.status === "on") setState("on")
    else setOpen(true)
  }
  const send = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      await call("POST", { email: email.trim() })
      setState("mail_sent")
      setOpen(false)
    } catch {
      setProblem(failed)
    }
    setBusy(false)
  }
  const stop = async () => {
    const { discordId } = signedIn()
    if (!discordId) return
    setBusy(true)
    setProblem(null)
    await call("DELETE", { discordId }).then(() => setState("off"), () => setProblem(failed))
    setBusy(false)
  }

  return (
    <NoticeContext.Provider value={{ state, busy, ask: () => void ask(), stop: () => void stop(), problem }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-extrabold">{text({ en: "We tell you when it starts", de: "Wir sagen dir, wenn es losgeht" })}</DialogTitle>
            <DialogDescription className="text-[15px]">{text({ en: "You get one mail when paid plans start. Then we delete your address.", de: "Du bekommst eine Mail, wenn die Bezahlpläne starten. Danach löschen wir deine Adresse." })}</DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void send(event)} className="grid gap-4">
            <label className="grid gap-1.5 font-medium">
              {text({ en: "Your email", de: "Deine E-Mail" })}
              <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="field" />
            </label>
            <p className="text-sm text-foreground/65">
              {text({ en: "We first send you a link to confirm. You can cancel at any time. More in the ", de: "Wir schicken dir zuerst einen Link zum Bestätigen. Abbestellen kannst du jederzeit. Mehr dazu in der " })}
              <a href={`${legalHref("/privacy", language)}#emails`} className="text-primary underline underline-offset-2">{text({ en: "privacy policy", de: "Datenschutzerklärung" })}</a>.
            </p>
            {problem && <p role="alert" className="text-amber-300">{problem}</p>}
            <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-60">{text({ en: "Tell me when it starts", de: "Sag mir Bescheid, wenn es losgeht" })}</button>
          </form>
        </DialogContent>
      </Dialog>
    </NoticeContext.Provider>
  )
}

export function PlanNoticeButton({ className }: { className?: string }) {
  const text = useText()
  const { state, busy, ask, stop, problem } = useContext(NoticeContext)
  return (
    <div role="status">
      {state === "off" ? (
        <button type="button" onClick={ask} disabled={busy} className={cn("btn btn-line disabled:opacity-60", className)}>
          <BellRing aria-hidden size={17} className="shrink-0" /> {text({ en: "Tell me when it starts", de: "Sag mir Bescheid, wenn es losgeht" })}
        </button>
      ) : (
        <p className="flex min-h-11 flex-wrap items-center gap-x-3 text-[15px]">
          <span className="flex items-center gap-2 font-medium">
            <Check aria-hidden size={18} className="shrink-0 text-emerald-400" /> {state === "on" ? text({ en: "You will get a mail.", de: "Du bekommst eine Mail." }) : text({ en: "Now confirm it in the mail we have sent you.", de: "Bestätige es jetzt in der Mail, die wir dir geschickt haben." })}
          </span>
          {state === "on" && <button type="button" onClick={stop} disabled={busy} className="min-h-11 text-foreground/70 underline underline-offset-4 hover:text-foreground">{text({ en: "Cancel it", de: "Abbestellen" })}</button>}
        </p>
      )}
      {problem && <p className="mt-1 text-sm text-amber-300">{problem}</p>}
    </div>
  )
}
