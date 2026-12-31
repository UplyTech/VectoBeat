"use client"

import { useEffect, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { MATCHES, RULE_LIMIT, complete, isComplete, type Rule, type RuleBoard, type RuleThen, type RuleWhen } from "./rules"
import { Block, PlanLock, Switch } from "./ui"
import { useBot, useBotAction } from "./use-bot"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { MOODS, type MoodId } from "@/lib/welcome"

const VOLUMES = [10, 20, 30, 40, 50, 60, 70, 80]
const inline = "field inline-block w-auto max-w-full align-baseline leading-normal"

/** Rules that read like a sentence. Every change is saved at once. */
export function RulesBlock({ guildId, locked }: { guildId: string; locked: boolean }) {
  const text = useText()
  const { value: board, error, loading, reload } = useBot<RuleBoard>(guildId, "rules")
  const { run, say } = useBotAction(guildId)
  const [drafts, setDrafts] = useState<Rule[]>([])

  const save = async (rule: Rule) => {
    const saved = await run<Rule>("rule-save", rule)
    await reload()
    return saved
  }
  const remove = async (rule: Rule) => {
    if ((await run("rule-delete", { id: rule.id })) === null) return
    await reload()
    say(text({ en: "Rule deleted", de: "Regel gelöscht" }), async () => {
      await save(rule)
    })
  }
  const keepDraft = async (place: number, rule: Rule) => {
    setDrafts((all) => all.map((entry, index) => (index === place ? rule : entry)))
    if (isComplete(rule) && (await save(rule))) setDrafts((all) => all.filter((_, index) => index !== place))
  }
  const count = (board?.rules.length ?? 0) + drafts.length

  return (
    <Block
      title={text({ en: "When this happens", de: "Wenn, dann" })}
      note={text({ en: "Rules the bot follows. Read them like a sentence.", de: "Regeln, an die sich der Bot hält. Lies sie wie einen Satz." })}
      actions={
        board && !locked && count < RULE_LIMIT && (
          <button type="button" className="btn btn-line" onClick={() => setDrafts((all) => [...all, { when: "join", then: "greeting", enabled: true }])}>
            <Plus size={18} /> {text({ en: "New rule", de: "Neue Regel" })}
          </button>
        )
      }
    >
      {error && <p role="alert" className="text-amber-300">{error}</p>}
      {loading && !board && <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {board && locked && (
        <PlanLock plan="starter">
          {count > 0
            ? text({ en: "Your rules are still here and rest until this server has Starter again.", de: "Deine Regeln sind noch da und ruhen, bis dieser Server wieder Starter hat." })
            : text({ en: "Write down what the bot should do on its own. For example: when somebody joins, then play their greeting.", de: "Schreib auf, was der Bot von selbst tun soll. Zum Beispiel: Wenn jemand dazukommt, dann läuft die Begrüßung dieser Person." })}
        </PlanLock>
      )}
      {board && !locked && count === 0 && (
        <p className="max-w-[60ch] text-foreground/65">
          {text({ en: "No rules yet. A good first one: when the queue is empty, then play something calm.", de: "Noch keine Regel. Eine gute erste: Wenn die Warteschlange leer ist, dann läuft etwas Ruhiges." })}
        </p>
      )}
      {board && (
        <ul>
          {board.rules.map((rule) => (
            <Sentence key={rule.id} rule={rule} board={board} onChange={(next) => (isComplete(next) ? save(next) : undefined)} onDelete={() => void remove(rule)} />
          ))}
          {drafts.map((rule, place) => (
            <Sentence key={`draft-${place}`} rule={rule} board={board} fresh onChange={(next) => void keepDraft(place, next)} onDelete={() => setDrafts((all) => all.filter((_, index) => index !== place))} />
          ))}
        </ul>
      )}
    </Block>
  )
}

function Sentence({ rule: stored, board, fresh = false, onChange, onDelete }: { rule: Rule; board: RuleBoard; fresh?: boolean; onChange: (_rule: Rule) => unknown; onDelete: () => void }) {
  const text = useText()
  const locale = useLocale()
  const [rule, setRule] = useState(stored)
  const kept = JSON.stringify(stored)
  useEffect(() => setRule(JSON.parse(kept) as Rule), [kept])

  const change = (part: Partial<Rule>) => {
    const next = complete({ ...rule, ...part }, board.playlists)
    setRule(next)
    // A new rule waits for the button, so that nobody has half a rule running.
    if (!fresh) onChange(next)
  }
  const whens: Record<RuleWhen, string> = {
    join: text({ en: "somebody joins the channel", de: "jemand den Kanal betritt" }),
    empty: text({ en: "the queue is empty", de: "die Warteschlange leer ist" }),
    time: text({ en: "it is", de: "es … Uhr ist:" }),
    game: text({ en: "somebody starts a game", de: "jemand ein Spiel startet" }),
  }
  const thens: Record<RuleThen, string> = {
    greeting: text({ en: "play their greeting", de: "läuft das Begrüßungslied" }),
    playlist: text({ en: "play the playlist", de: "läuft die Playlist" }),
    quieter: text({ en: "turn it down to", de: "wird es leiser, auf" }),
    mood: text({ en: "play the mood", de: "läuft die Stimmung" }),
  }
  const hint =
    rule.then === "greeting"
      ? text({ en: "At most 5 seconds. Everyone picks their own song in Discord with /greeting set, and without one nothing plays.", de: "Höchstens 5 Sekunden. Jede Person sucht ihr Lied selbst aus, in Discord mit /greeting set. Ohne eigenes Lied läuft nichts." })
      : rule.when === "game"
        ? board.seesGames
          ? text({ en: "Counts only for people who have agreed with /privacy games.", de: "Gilt nur für Leute, die mit /privacy games zugestimmt haben." })
          : text({ en: "The bot may not see games yet, so this rule is waiting. It starts once Discord allows it.", de: "Der Bot darf Spiele noch nicht sehen, deshalb wartet diese Regel. Sie gilt, sobald Discord es erlaubt." })
        : rule.when === "time" && rule.then !== "quieter"
          ? text({ en: "Only while the bot is in a voice channel. In the schedule it comes by itself.", de: "Nur wenn der Bot schon in einem Sprachkanal ist. Im Zeitplan kommt er von selbst." })
          : null
  const upper = (name: string) => name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)

  return (
    <li className="border-b border-border/70 py-4 first:pt-0 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className={cn("min-w-0 flex-1 basis-72 text-lg leading-[2.9rem]", !rule.enabled && "opacity-60")}>
          {text({ en: "When", de: "Wenn" })}{" "}
          <select aria-label={text({ en: "When does it happen?", de: "Wann passiert es?" })} value={rule.when} onChange={(event) => change({ when: event.target.value as RuleWhen })} className={inline}>
            {(Object.keys(whens) as RuleWhen[]).map((when) => (
              <option key={when} value={when}>{whens[when]}</option>
            ))}
          </select>
          {(rule.when === "time" || rule.when === "game") && " "}
          {rule.when === "time" && <Clock label={text({ en: "Time", de: "Uhrzeit" })} value={rule.at ?? ""} onCommit={(at) => change({ at })} />}
          {rule.when === "game" && <Words label={text({ en: "Which game?", de: "Welches Spiel?" })} placeholder={text({ en: "any game", de: "egal welches" })} value={rule.game ?? ""} onCommit={(game) => change({ game })} />}
          {text({ en: ", then", de: ", dann" })}{" "}
          <select aria-label={text({ en: "What happens then?", de: "Was passiert dann?" })} value={rule.then} onChange={(event) => change({ then: event.target.value as RuleThen })} className={inline}>
            {MATCHES[rule.when].map((then) => (
              <option key={then} value={then} disabled={then === "playlist" && !board.playlists.length}>{thens[then]}</option>
            ))}
          </select>
          {rule.then !== "greeting" && " "}
          {rule.then === "playlist" && (
            <select aria-label={text({ en: "Playlist", de: "Playlist" })} value={rule.playlist ?? ""} onChange={(event) => change({ playlist: event.target.value })} className={inline}>
              {rule.playlist && !board.playlists.includes(rule.playlist) && <option value={rule.playlist}>{text({ en: `${upper(rule.playlist)} (deleted)`, de: `${upper(rule.playlist)} (gelöscht)` })}</option>}
              {board.playlists.map((name) => (
                <option key={name} value={name}>{upper(name)}</option>
              ))}
            </select>
          )}
          {rule.then === "mood" && (
            <select aria-label={text({ en: "Mood", de: "Stimmung" })} value={rule.mood} onChange={(event) => change({ mood: event.target.value as MoodId })} className={inline}>
              {MOODS.map((mood) => (
                <option key={mood.id} value={mood.id}>{text(mood.name)}</option>
              ))}
            </select>
          )}
          {rule.then === "quieter" && (
            <select aria-label={text({ en: "Volume", de: "Lautstärke" })} value={rule.volume} onChange={(event) => change({ volume: Number(event.target.value) })} className={inline}>
              {[...new Set([...VOLUMES, rule.volume ?? 40])].sort((a, b) => a - b).map((volume) => (
                <option key={volume} value={volume}>{volume} %</option>
              ))}
            </select>
          )}
          {rule.then === "quieter" && rule.when === "time" && (
            <>
              {" "}
              {text({ en: "until", de: "bis" })} <Clock label={text({ en: "Until", de: "Bis" })} value={rule.until ?? ""} onCommit={(until) => change({ until })} />
            </>
          )}
          .
        </div>
        <div className="flex min-h-11 items-center gap-3">
          {fresh ? (
            <button type="button" className="btn btn-flow" disabled={!isComplete(rule)} onClick={() => onChange(rule)}>{text({ en: "Save rule", de: "Regel speichern" })}</button>
          ) : (
            <Switch checked={rule.enabled} onChange={(enabled) => change({ enabled })} label={text({ en: "Rule is on", de: "Regel ist an" })} />
          )}
          <button type="button" onClick={onDelete} aria-label={fresh ? text({ en: "Discard", de: "Verwerfen" }) : text({ en: "Delete rule", de: "Regel löschen" })} className="grid size-11 place-items-center rounded-lg text-foreground/60 hover:bg-foreground/8 hover:text-foreground">
            <Trash2 size={18} />
          </button>
        </div>
      </div>
      {hint && <p className="mt-1.5 max-w-[62ch] text-base text-foreground/60">{hint}</p>}
    </li>
  )
}

/** Saved when the field is left. An empty one is somebody still typing. */
function Clock({ label, value, onCommit }: { label: string; value: string; onCommit: (_value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return <input type="time" aria-label={label} value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={() => (draft ? draft !== value && onCommit(draft) : setDraft(value))} className={cn(inline, "w-32")} />
}

function Words({ label, value, placeholder, onCommit }: { label: string; value: string; placeholder: string; onCommit: (_value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return <input aria-label={label} value={draft} maxLength={60} placeholder={placeholder} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} onBlur={() => draft.trim() !== value && onCommit(draft.trim())} className={cn(inline, "w-44")} />
}
