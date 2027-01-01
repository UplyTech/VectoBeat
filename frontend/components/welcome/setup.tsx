"use client"

/** The questions after the bot has arrived. */
import { useCallback, useState } from "react"
import { Finish, type Saved } from "./finish"
import { Frame, Notice } from "./parts"
import { CHANNEL_STEP, Questions, SKIP_STEP, type WelcomeInfo } from "./questions"
import { SmartLink } from "@/components/site/smart-link"
import { ApiError, apiClient } from "@/lib/api-client"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { QUESTIONS, clearDraft, readDraft, writeDraft, type MoodId, type WelcomeAnswers, type WelcomeDraft } from "@/lib/welcome"
import type { Trouble } from "./trouble"
import { ENDPOINT, headers, POLL_ROUNDS } from "./requests"
import { useArrival } from "./use-arrival"
import { SignIn } from "./pick"

export function Setup({ guildId, discordId, name }: { guildId: string; discordId: string; name?: string }) {
  const text = useText()
  const [info, setInfo] = useState<WelcomeInfo | null>(null)
  const [trouble, setTrouble] = useState<Trouble | null>(null)
  const [round, setRound] = useState(0)
  const [draft, setDraft] = useState<WelcomeDraft>({ step: 0, answers: {} })
  // A new number starts the questions again, at the step of the draft.
  const [run, setRun] = useState(0)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<{ step: number; words: string } | null>(null)
  const [done, setDone] = useState<{ saved: Saved; mood?: MoodId } | null>(null)
  const serverName = name ?? text({ en: "Your server", de: "Dein Server" })

  const load = useCallback(
    () => apiClient<WelcomeInfo>(`${ENDPOINT}?${new URLSearchParams({ guildId, discordId })}`, { headers: headers(), credentials: "include", cache: "no-store" }),
    [guildId, discordId],
  )

  // The bot needs a moment to appear on a new server: ask every three seconds, for one minute.
  const ready = Boolean(info)
  const waiting = !ready && round < POLL_ROUNDS && (trouble === null || trouble === "missing" || trouble === "offline")
  useArrival({ waiting, load, setDraft, guildId, setInfo, setTrouble, setRound, round })

  const finish = async (answers: WelcomeAnswers) => {
    setSaving(true)
    setProblem(null)
    try {
      const saved = await apiClient<Saved>(ENDPOINT, { method: "POST", headers: headers(), credentials: "include", body: JSON.stringify({ guildId, discordId, answers }) })
      clearDraft(window.localStorage, guildId)
      setDone({ saved, mood: answers.mood })
    } catch (error) {
      const code = error instanceof ApiError ? error.message : ""
      const step = code === "channel_missing" ? CHANNEL_STEP : code === "role_missing" ? SKIP_STEP : null
      if (step === null) {
        const words =
          error instanceof ApiError && error.status === 401
            ? text({ en: "You are signed out. Reload the page and sign in, your answers are kept.", de: "Du bist abgemeldet. Lade die Seite neu und melde dich an, deine Antworten bleiben." })
            : text({ en: "Saving did not work. Your answers are still here, try again in a moment.", de: "Das Speichern hat nicht geklappt. Deine Antworten sind noch da, versuch es gleich nochmal." })
        setProblem({ step: QUESTIONS - 1, words })
      } else {
        // Somebody deleted it in Discord in the meantime: ask this one question again.
        const { channelId, skipMode, djRoles, ...rest } = answers
        const next = { step, answers: step === CHANNEL_STEP ? { ...rest, skipMode, djRoles } : { ...rest, channelId } }
        writeDraft(window.localStorage, guildId, next)
        setDraft(readDraft(window.localStorage, guildId))
        const fresh = await load().catch(() => null)
        if (fresh) setInfo(fresh)
        setProblem({ step, words: step === CHANNEL_STEP ? text({ en: "This voice channel no longer exists. Please choose another one.", de: "Diesen Sprachkanal gibt es nicht mehr. Bitte wähl einen anderen." }) : text({ en: "This role no longer exists. Please choose another one.", de: "Diese Rolle gibt es nicht mehr. Bitte wähl eine andere." }) })
        setRun((value) => value + 1)
      }
    } finally {
      setSaving(false)
    }
  }

  if (done) {
    return (
      <Frame>
        <Finish guildId={guildId} serverName={serverName} mood={done.mood} saved={done.saved} />
      </Frame>
    )
  }
  if (info) {
    return (
      <Frame>
        <Questions key={run} guildId={guildId} info={info} draft={draft} problem={problem} saving={saving} onFinish={(answers) => void finish(answers)} />
      </Frame>
    )
  }
  if (trouble === "no-access" || trouble === "signed-out") {
    return (
      <Frame>
        <Notice
          title={trouble === "no-access" ? text({ en: "This server is not on your list.", de: "Dieser Server steht nicht auf deiner Liste." }) : text({ en: "Please sign in again.", de: "Bitte melde dich neu an." })}
          actions={
            <>
              <SignIn guildId={guildId} />
              <a href="/welcome" className="btn btn-lg btn-line">
                {text({ en: "Choose another server", de: "Anderen Server wählen" })}
              </a>
            </>
          }
        >
          {trouble === "no-access"
            ? text({ en: "Only people who manage a server on Discord can set it up. Is it brand new? Then sign in once more, so that we see it.", de: "Einrichten dürfen nur Leute, die den Server auf Discord verwalten. Er ist ganz neu? Dann melde dich noch einmal an, damit wir ihn sehen." })
            : text({ en: "Your sign-in has expired. Afterwards you come right back here.", de: "Deine Anmeldung ist abgelaufen. Danach landest du gleich wieder hier." })}
        </Notice>
      </Frame>
    )
  }
  const again = () => {
    setTrouble(null)
    setRound(0)
  }
  return (
    <Frame>
      <Notice
        live
        title={
          trouble === "offline"
            ? text({ en: "The bot is not answering.", de: "Der Bot antwortet gerade nicht." })
            : trouble === "missing" && !waiting
              ? text({ en: "The bot has not arrived.", de: "Der Bot ist nicht angekommen." })
              : text({ en: "The bot is on its way.", de: "Der Bot ist unterwegs." })
        }
        actions={
          trouble && (
            <>
              <button type="button" onClick={again} className={waiting ? "btn btn-lg btn-line" : "btn btn-lg btn-flow"}>
                {text({ en: "Check again", de: "Nochmal prüfen" })}
              </button>
              {trouble === "missing" && !waiting && <SmartLink link={LINKS.invite} className="btn btn-lg btn-line" />}
              {trouble === "offline" && <SmartLink link={LINKS.status} className="btn btn-lg btn-quiet" />}
            </>
          )
        }
      >
        {trouble === "offline"
          ? waiting
            ? text({ en: "That is on our side. We keep trying, you do not have to do anything.", de: "Das liegt an uns. Wir versuchen es weiter, du musst nichts tun." })
            : text({ en: "That is on our side. Try again in a few minutes. The status page says whether something is broken.", de: "Das liegt an uns. Versuch es in ein paar Minuten nochmal. Auf der Statusseite steht, ob etwas kaputt ist." })
          : waiting
            ? text({ en: "It takes a few seconds until it shows up on a new server. This page goes on by itself.", de: "Auf einem neuen Server dauert es ein paar Sekunden, bis er da ist. Die Seite geht dann von allein weiter." })
            : text({ en: "We looked for a minute. Is it in the member list of your server? If not, add it once more.", de: "Wir haben eine Minute lang geschaut. Steht er in der Mitgliederliste deines Servers? Wenn nicht, hol ihn noch einmal dazu." })}
      </Notice>
    </Frame>
  )
}
