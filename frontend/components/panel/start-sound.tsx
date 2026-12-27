"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"
import { SettingRow } from "./feature-settings"
import { Block, Switch } from "./ui"
import { useUndo } from "./undo"
import { usePanelRequest } from "./use-panel-request"
import { useText } from "@/lib/ui-language"

type Setup = { volume: number; autoplay: boolean; homeChannelId: string | null; channels: Array<{ id: string; name: string }> }

/** What the bot itself keeps per server: volume at the start, the usual channel and playing on. */
export function useBotSetup(guildId: string) {
  const text = useText()
  const ask = usePanelRequest()
  const { say } = useUndo()
  const [setup, setSetup] = useState<Setup | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let stale = false
    ask<{ setup: Setup }>("/api/control-panel/welcome", { data: { guildId } })
      .then((answer) => !stale && setSetup(answer.setup))
      .catch(() => !stale && setFailed(true))
    return () => {
      stale = true
    }
  }, [ask, guildId])

  const save = async (shown: Partial<Setup>, answers: Record<string, unknown>, back?: () => unknown) => {
    const before = setup
    setSetup((old) => old && { ...old, ...shown })
    try {
      await ask("/api/control-panel/welcome", { method: "POST", data: { guildId, answers } })
      setFailed(false)
      say(back ? text({ en: "Saved.", de: "Gespeichert." }) : text({ en: "Back to how it was.", de: "Wieder wie vorher." }), back)
    } catch {
      setSetup(before)
      setFailed(true)
    }
  }
  return { setup, failed, save }
}

export function StartSound({ guildId }: { guildId: string }) {
  const text = useText()
  const { setup, failed, save } = useBotSetup(guildId)
  const [volume, setVolume] = useState(100)
  const stored = useRef(100)
  useEffect(() => {
    if (!setup) return
    stored.current = setup.volume
    setVolume(setup.volume)
  }, [setup])
  const commit = () => {
    const before = stored.current
    if (volume === before) return
    stored.current = volume
    void save({ volume }, { volume }, () => save({ volume: before }, { volume: before }))
  }
  const channel = (id: string | null) => {
    const before = setup?.homeChannelId ?? null
    void save({ homeChannelId: id }, { channelId: id }, () => save({ homeChannelId: before }, { channelId: before }))
  }

  return (
    <Block title={text({ en: "When music starts", de: "Wenn Musik startet" })}>
      {failed && <p role="alert" className="mb-3 text-amber-300">{text({ en: "The bot is not answering, so this cannot be changed right now.", de: "Der Bot antwortet nicht. Das hier lässt sich gerade nicht ändern." })}</p>}
      <SettingRow id="start-volume" label={text({ en: "Volume at the start", de: "Lautstärke zu Beginn" })} description={text({ en: "Applies when the bot joins a voice channel.", de: "Gilt, wenn der Bot in einen Sprachkanal kommt." })} wide>
        <span className="flex items-center gap-3">
          <input id="start-volume" type="range" min={0} max={100} step={5} value={Math.min(100, volume)} disabled={!setup} aria-describedby="start-volume-hint" onChange={(event) => setVolume(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} className="slider w-full" style={{ "--fill": `${Math.min(100, volume)}%` } as CSSProperties} />
          <span className="w-14 text-right tabular-nums">{setup ? `${volume} %` : "…"}</span>
        </span>
      </SettingRow>
      <SettingRow id="home-channel" label={text({ en: "Usual voice channel", de: "Üblicher Sprachkanal" })} description={text({ en: "The bot goes there when somebody starts music in the browser.", de: "Dorthin geht der Bot, wenn jemand im Browser Musik startet." })} wide>
        <select id="home-channel" value={setup?.homeChannelId ?? ""} disabled={!setup} aria-describedby="home-channel-hint" onChange={(event) => channel(event.target.value || null)} className="field disabled:opacity-50">
          <option value="">{text({ en: "Where the most people are", de: "Wo die meisten Leute sind" })}</option>
          {setup?.channels.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
      </SettingRow>
    </Block>
  )
}

/** Playing on needs the permission in the settings and the switch in the bot. This row sets both. */
export function PlayOn({ guildId, allowed, locked, onSaved }: { guildId: string; allowed: boolean; locked: boolean; onSaved: (_on: boolean) => void }) {
  const text = useText()
  const { setup, failed, save } = useBotSetup(guildId)
  const on = allowed && Boolean(setup?.autoplay)
  const set = (next: boolean, undoable = true): Promise<void> => save({ autoplay: next }, { autoplay: next }, undoable ? () => set(!next, false) : undefined).then(() => onSaved(next || allowed))
  return (
    <SettingRow id="play-on" label={text({ en: "Keep playing", de: "Weiterspielen" })} description={failed ? text({ en: "The bot is not answering right now.", de: "Der Bot antwortet gerade nicht." }) : text({ en: "When the queue is empty, the bot continues with songs that fit.", de: "Ist die Warteschlange leer, macht der Bot mit passenden Liedern weiter." })} lockedBy={locked ? "pro" : undefined}>
      <Switch id="play-on" describedBy="play-on-hint" checked={on} disabled={locked || !setup} onChange={(next) => void set(next)} label={text({ en: "Keep playing", de: "Weiterspielen" })} />
    </SettingRow>
  )
}
