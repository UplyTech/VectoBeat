"use client"

import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"
import { AreaHeader, Line, SureButton, useTeamAction } from "../parts"

type Action = { key: string; title: Words; what: Words; ask?: Words }
const ACTIONS: Action[] = [
  { key: "hot_patch", title: { en: "Load changes without a break", de: "Änderungen ohne Pause laden" }, what: { en: "Settings and extensions are read again. The music plays on.", de: "Einstellungen und Erweiterungen werden neu gelesen. Die Musik läuft weiter." } },
  { key: "reload_commands", title: { en: "Load the commands again", de: "Befehle neu laden" }, what: { en: "When a command is missing in Discord or an old one is still there.", de: "Wenn in Discord ein Befehl fehlt oder ein alter noch da ist." } },
  { key: "reload", title: { en: "Load the settings again", de: "Einstellungen neu laden" }, what: { en: "Forgets stored answers and reads everything afresh.", de: "Vergisst zwischengespeicherte Antworten und liest alles frisch." } },
  { key: "restart", title: { en: "Restart the bot", de: "Bot neu starten" }, what: { en: "The music stops everywhere for about a minute.", de: "Die Musik stoppt überall für etwa eine Minute." }, ask: { en: "Interrupt the music everywhere?", de: "Musik überall unterbrechen?" } },
  { key: "start", title: { en: "Start the bot", de: "Bot starten" }, what: { en: "Only if he is not running.", de: "Nur wenn er gerade nicht läuft." } },
  { key: "stop", title: { en: "Stop the bot", de: "Bot anhalten" }, what: { en: "He leaves all voice channels and stays away until somebody starts him.", de: "Er verlässt alle Sprachkanäle und bleibt weg, bis ihn jemand startet." }, ask: { en: "Stop him for everybody?", de: "Für alle anhalten?" } },
  { key: "restart_frontend", title: { en: "Restart the website", de: "Website neu starten" }, what: { en: "Website and Control Panel are gone for a moment.", de: "Website und Control Panel sind kurz weg." }, ask: { en: "Restart now?", de: "Jetzt neu starten?" } },
]

export function BotTool() {
  const text = useText()
  const { run, busy } = useTeamAction()
  const act = (key: string) => run("/api/admin/bot-control", "POST", { action: key }, text({ en: "The bot has got the message", de: "Der Bot hat Bescheid bekommen" }))
  return (
    <>
      <AreaHeader area="bot" />
      <ul>
        {ACTIONS.map((action) => (
          <Line
            key={action.key}
            title={text(action.title)}
            side={
              action.ask ? (
                <SureButton disabled={busy} question={text(action.ask)} yes={text({ en: "Yes", de: "Ja" })} onYes={() => act(action.key)}>{text(action.title)}</SureButton>
              ) : (
                <button type="button" disabled={busy} onClick={() => void act(action.key)} className="btn btn-sm btn-line disabled:opacity-50">{text(action.title)}</button>
              )
            }
          >
            {text(action.what)}
          </Line>
        ))}
      </ul>
    </>
  )
}
