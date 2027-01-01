"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { RULE_LIMIT, isComplete, type Rule, type RuleBoard } from "./rules"
import { Block, PlanLock } from "./ui"
import { useBot, useBotAction } from "./use-bot"
import { useText } from "@/lib/ui-language"
import { Sentence } from "./rules/sentence"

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
