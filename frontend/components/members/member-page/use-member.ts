/** What a member sees and asks for. */
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { useText } from "@/lib/ui-language"
import { codeOf, POLL, WORDS, type MemberState } from "./words"

export const useMember = ({ session, ask, guildId }: {
  session: { id: string; name: string; } | "loading" | null
  ask: <R>(path: string, { method, data }?: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; data?: Record<string, unknown>; }) => Promise<R>
  guildId: string
}) => {
  const text = useText()

  const [state, setState] = useState<MemberState | null>(null)
  const [closed, setClosed] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const [position, setPosition] = useState(0)
  const since = useRef(0)
  const signedIn = typeof session === "object" && session !== null

  const send = useCallback(async <R,>(action: string, data?: Record<string, string>) => (await ask<{ result: R }>("/api/members", { method: "POST", data: { guildId, action, data } })).result, [ask, guildId])
  const load = useCallback(async () => {
    try {
      setState(await send<MemberState>("state"))
      since.current = performance.now()
      setClosed(null)
    } catch (failure) {
      setClosed(codeOf(failure) || "bot_unreachable")
    }
  }, [send])

  useEffect(() => {
    if (!signedIn) return
    void load()
    const poll = window.setInterval(() => document.visibilityState === "visible" && void load(), POLL)
    return () => window.clearInterval(poll)
  }, [signedIn, load])
  useEffect(() => {
    setPosition(state?.position ?? 0)
    if (!state?.nowPlaying || state.paused) return
    const end = state.nowPlaying.duration
    const tick = window.setInterval(() => setPosition(Math.min(end, state.position + performance.now() - since.current)), 500)
    return () => window.clearInterval(tick)
  }, [state])

  const attempt = async (work: () => Promise<string>) => {
    setBusy(true)
    setNote(null)
    try {
      setNote({ good: true, words: await work() })
    } catch (failure) {
      setNote({ good: false, words: text(WORDS[codeOf(failure)] ?? { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }) })
    }
    setBusy(false)
    void load()
  }
  const more = (count: number) => (count === 1 ? text({ en: "1 more vote is needed.", de: "Es fehlt noch 1 Stimme." }) : text({ en: `${count} more votes are needed.`, de: `Es fehlen noch ${count} Stimmen.` }))
  const request = (event: FormEvent) => {
    event.preventDefault()
    const wish = query.trim()
    if (!wish) return
    void attempt(async () => {
      const answer = await send<{ status: "added" | "vote"; title: string; missing?: number }>("request", { query: wish })
      setQuery("")
      return answer.status === "added" ? text({ en: `“${answer.title}” is in the queue.`, de: `„${answer.title}“ ist in der Warteschlange.` }) : text({ en: `“${answer.title}” is put to the vote. `, de: `Über „${answer.title}“ wird abgestimmt. ` }) + more(answer.missing ?? 1)
    })
  }

  return { attempt, send, more, signedIn, state, closed, position, busy, request, query, setQuery, note }
}
