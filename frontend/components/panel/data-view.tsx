"use client"

import { useState } from "react"
import Link from "next/link"
import { FileDown } from "lucide-react"
import { FeatureSettings, SettingRow } from "./feature-settings"
import { Block, ViewHeader } from "./ui"
import { saveFile, usePanelRequest } from "./use-panel-request"
import type { ServerSettingsState } from "./use-server-settings"
import type { MembershipTier } from "@/lib/memberships"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { useText } from "@/lib/ui-language"

type Outcome = { delivered: boolean; status?: number; reason?: string }

export function DataView({ guildId, tier, state }: { guildId: string; tier: MembershipTier; state: ServerSettingsState }) {
  const text = useText()
  const ask = usePanelRequest()
  const { settings } = state
  const plan = getPlanCapabilities(tier).serverSettings
  const [test, setTest] = useState<{ good: boolean; words: string } | "busy" | null>(null)
  const [failed, setFailed] = useState(false)

  const send = async () => {
    setTest("busy")
    const answer = await ask<Outcome>("/api/control-panel/webhook-test", { method: "POST", data: { guildId } }).catch((): Outcome => ({ delivered: false }))
    if (answer.delivered) return setTest({ good: true, words: text({ en: "Arrived. Your address has answered.", de: "Angekommen. Deine Adresse hat geantwortet." }) })
    setTest({
      good: false,
      words: answer.status
        ? text({ en: `Your address answered with an error (${answer.status}).`, de: `Deine Adresse hat mit einem Fehler geantwortet (${answer.status}).` })
        : text({ en: "Your address did not answer. Check whether it is right and can be reached from the internet.", de: "Deine Adresse hat nicht geantwortet. Prüfe, ob sie stimmt und aus dem Internet erreichbar ist." }),
    })
  }
  const download = async () => {
    setFailed(false)
    try {
      saveFile(await ask<Blob>("/api/analytics/export", { data: { guildId } }), `vectobeat-events-${new Date().toISOString().slice(0, 10)}.jsonl`)
    } catch {
      setFailed(true)
    }
  }

  return (
    <>
      <ViewHeader title={text({ en: "Data and events", de: "Daten und Ereignisse" })} intro={text({ en: "What is recorded, and how your own programs hear about it.", de: "Was aufgezeichnet wird und wie deine eigenen Programme davon erfahren." })} />
      <div className="space-y-5">
        <FeatureSettings
          groups={["analytics", "webhooks"]}
          loading={state.loading}
          settings={settings}
          tier={tier}
          onChange={state.change}
          hide={settings.exportWebhooks ? [] : ["webhookEndpoint", "webhookSecret", "webhookEvents"]}
          extra={{
            webhooks: settings.exportWebhooks && settings.webhookEndpoint && (
              <SettingRow id="webhook-test" label={text({ en: "Does it arrive?", de: "Kommt es an?" })} description={text({ en: "Sends one test event to your address.", de: "Schickt ein Test-Ereignis an deine Adresse." })}>
                <span className="flex flex-wrap items-center gap-3">
                  <span role="status" className={typeof test === "object" && test?.good ? "text-emerald-400" : "text-amber-300"}>{typeof test === "object" ? test?.words : ""}</span>
                  <button aria-describedby="webhook-test-hint" type="button" disabled={test === "busy"} onClick={() => void send()} className="btn btn-sm btn-line disabled:opacity-55">
                    {test === "busy" ? text({ en: "Sending …", de: "Wird gesendet …" }) : text({ en: "Send a test", de: "Test senden" })}
                  </button>
                </span>
              </SettingRow>
            ),
          }}
        />
        {plan.exportWebhooks && plan.maxAnalyticsMode === "predictive" && (
          <Block title={text({ en: "Take your data with you", de: "Daten mitnehmen" })} note={text({ en: "A text file with one event per line, for your own evaluation.", de: "Eine Textdatei mit einem Ereignis pro Zeile, für eigene Auswertungen." })} actions={<button type="button" onClick={() => void download()} className="btn btn-sm btn-line"><FileDown size={16} /> {text({ en: "Download", de: "Herunterladen" })}</button>}>
            {failed && <p role="alert" className="mb-3 text-amber-300">{text({ en: "The file could not be created. Please try again.", de: "Die Datei ließ sich nicht erstellen. Bitte versuch es noch einmal." })}</p>}
            <p className="text-foreground/70">
              {text({ en: "Your own programs can also read the numbers themselves. ", de: "Deine eigenen Programme können die Zahlen auch selbst abholen. " })}
              <Link href="/developer" className="font-medium text-primary underline underline-offset-4">
                {text({ en: "How that works", de: "So geht das" })}
              </Link>
            </p>
          </Block>
        )}
      </div>
    </>
  )
}
