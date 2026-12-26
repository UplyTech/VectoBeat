"use client"

import { useState, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { FeatureSettings, SettingRow, TextSetting } from "./feature-settings"
import { ViewHeader } from "./ui"
import { useUndo } from "./undo"
import { usePanelRequest } from "./use-panel-request"
import type { ServerSettingsState } from "./use-server-settings"
import { BotMessage } from "@/components/site/bot-message"
import { ApiError } from "@/lib/api-client"
import { BRANDING_CNAME_TARGET } from "@/lib/config"
import type { MembershipTier } from "@/lib/memberships"
import { TIER_SEQUENCE, type ServerFeatureSettings } from "@/lib/server-settings"
import { useText } from "@/lib/ui-language"

const FIELDS = ["customDomain", "assetPackUrl", "mailFromAddress", "embedLogoUrl", "embedCtaLabel", "embedCtaUrl"] as const
type Field = (typeof FIELDS)[number]

/** Name and look: how commands begin and how the messages appear, with a preview beside it. */
export function LookView({ guildId, tier, state }: { guildId: string; tier: MembershipTier; state: ServerSettingsState }) {
  const text = useText()
  const { settings } = state
  const starter = TIER_SEQUENCE.indexOf(tier) >= TIER_SEQUENCE.indexOf("starter")
  const prefix = starter ? settings.customPrefix : "!"
  return (
    <>
      <ViewHeader title={text({ en: "Name and look", de: "Name und Aussehen" })} intro={text({ en: "How the bot appears on your server.", de: "So tritt der Bot auf deinem Server auf." })} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <FeatureSettings groups={["branding"]} loading={state.loading} settings={settings} tier={tier} onChange={state.change} hide={settings.prefixEnabled ? [] : ["customPrefix"]} />
          {starter && !state.loading && <Branding guildId={guildId} state={state} />}
        </div>
        <figure className="xl:sticky xl:top-8">
          <BotMessage command={settings.prefixEnabled ? `${prefix}play Late Moon` : "/play Late Moon"} title={text({ en: "Now playing", de: "Läuft gerade" })} tint={starter ? settings.brandingAccentColor : undefined}>
            Late Moon, Velvet Exit
            {starter && settings.embedCtaLabel && settings.embedCtaUrl && <span className="mt-2 block text-[#5ea8ff]">{settings.embedCtaLabel}</span>}
          </BotMessage>
          <figcaption className="mt-3 text-[15px] text-foreground/60">{text({ en: "This is how a message looks with your settings.", de: "So sieht eine Nachricht mit deinen Einstellungen aus." })}</figcaption>
        </figure>
      </div>
    </>
  )
}

function Fold({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-border bg-card px-5 sm:px-6">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-lg font-semibold">{title}</span>
          <span className="block text-[15px] text-foreground/60">{note}</span>
        </span>
        <ChevronDown aria-hidden size={18} className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-border/70 py-5">{children}</div>
    </details>
  )
}

function Branding({ guildId, state }: { guildId: string; state: ServerSettingsState }) {
  const text = useText()
  const ask = usePanelRequest()
  const { say } = useUndo()
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { settings, adopt } = state
  const confirmed = settings.customDomainStatus === "verified"

  const send = async (action: "save" | "mark_active" | "reset", data: Partial<Record<Field, string>> = {}) => {
    setBusy(true)
    setProblem(null)
    try {
      const answer = await ask<{ settings: ServerFeatureSettings }>("/api/control-panel/domain-branding", { method: "POST", data: { guildId, action, ...data } })
      adopt(answer.settings)
      return answer.settings
    } catch (failure) {
      const missing = failure instanceof ApiError && failure.message.includes("entry_missing")
      setProblem(missing ? text({ en: "We cannot find the entry yet. After a change it can take a few hours.", de: "Wir finden den Eintrag noch nicht. Nach einer Änderung kann es ein paar Stunden dauern." }) : text({ en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }))
      return null
    } finally {
      setBusy(false)
    }
  }
  const store = async (changes: Partial<Record<Field, string>>, undoable = true) => {
    const before = Object.fromEntries(FIELDS.map((field) => [field, settings[field]])) as Record<Field, string>
    const answer = await send("save", { ...before, ...changes })
    if (!answer) return
    const refused = Object.entries(changes).some(([field, value]) => value && !answer[field as Field])
    if (refused) return setProblem(text({ en: "This address does not look right. Please check it.", de: "Diese Adresse sieht nicht richtig aus. Bitte prüfe sie." }))
    say(undoable ? text({ en: "Saved.", de: "Gespeichert." }) : text({ en: "Back to how it was.", de: "Wieder wie vorher." }), undoable ? () => store(before, false) : undefined)
  }
  const row = (field: Field, label: string, hint: string, placeholder: string, type: "text" | "url" | "email" = "text", maxLength = 500) => (
    <SettingRow id={field} label={label} description={hint} wide>
      <TextSetting id={field} type={type} value={settings[field]} placeholder={placeholder} maxLength={maxLength} disabled={busy} onCommit={(value) => void store({ [field]: value })} />
    </SettingRow>
  )

  return (
    <>
      {problem && <p role="alert" className="text-amber-300">{problem}</p>}
      <Fold title={text({ en: "Picture and link in messages", de: "Bild und Link in Nachrichten" })} note={text({ en: "Your logo and a link of your own below every message.", de: "Dein Logo und ein eigener Link unter jeder Nachricht." })}>
        {row("embedLogoUrl", text({ en: "Address of the picture", de: "Adresse des Bilds" }), text({ en: "Square, at least 128 pixels.", de: "Quadratisch, mindestens 128 Pixel." }), "https://example.com/logo.png", "url")}
        {row("embedCtaLabel", text({ en: "Text of the link", de: "Text des Links" }), text({ en: "For example: Our website", de: "Zum Beispiel: Unsere Website" }), "", "text", 80)}
        {row("embedCtaUrl", text({ en: "Where it leads", de: "Wohin er führt" }), text({ en: "Has to start with https://.", de: "Muss mit https:// beginnen." }), "https://example.com", "url")}
      </Fold>
      <Fold title={text({ en: "Own domain", de: "Eigene Domain" })} note={confirmed ? text({ en: `${settings.customDomain} is confirmed.`, de: `${settings.customDomain} ist bestätigt.` }) : settings.customDomain ? text({ en: `${settings.customDomain} is not confirmed yet.`, de: `${settings.customDomain} ist noch nicht bestätigt.` }) : text({ en: "Not set up. Most servers do not need it.", de: "Nicht eingerichtet. Die meisten Server brauchen sie nicht." })}>
        {row("customDomain", text({ en: "Your domain", de: "Deine Domain" }), text({ en: "For example music.your-domain.com", de: "Zum Beispiel musik.deine-domain.de" }), "music.example.com", "text", 150)}
        {settings.customDomain && !confirmed && (
          <div className="pt-4">
            <p className="max-w-[62ch] text-foreground/75">{text({ en: "Now create an entry of the type CNAME where you manage your domain:", de: "Leg jetzt dort, wo du deine Domain verwaltest, einen Eintrag vom Typ CNAME an:" })}</p>
            <dl className="mt-3 grid gap-x-6 gap-y-1 font-mono text-[15px] sm:grid-cols-[80px_minmax(0,1fr)]">
              <dt className="font-sans text-foreground/60">{text({ en: "Name", de: "Name" })}</dt>
              <dd className="break-all">{settings.customDomain}</dd>
              <dt className="font-sans text-foreground/60">{text({ en: "Target", de: "Ziel" })}</dt>
              <dd className="break-all">{settings.customDomainDnsRecord || BRANDING_CNAME_TARGET}</dd>
            </dl>
            <button type="button" disabled={busy} onClick={() => void send("mark_active").then((done) => done && say(text({ en: "Your domain is confirmed.", de: "Deine Domain ist bestätigt." })))} className="btn btn-line mt-4 disabled:opacity-55">
              {text({ en: "Check the entry", de: "Eintrag prüfen" })}
            </button>
          </div>
        )}
        {confirmed && (
          <>
            {row("mailFromAddress", text({ en: "Sender of emails", de: "Absender von E-Mails" }), text({ en: "An address at your domain.", de: "Eine Adresse bei deiner Domain." }), "music@example.com", "email", 120)}
            {row("assetPackUrl", text({ en: "File with your design", de: "Datei mit deinem Design" }), text({ en: "Only if we have agreed on one with you.", de: "Nur, wenn wir eine mit dir vereinbart haben." }), "https://example.com/design.json", "url")}
          </>
        )}
        {settings.customDomain && (
          <button type="button" disabled={busy} onClick={() => void store({ customDomain: "" })} className="btn btn-sm btn-quiet mt-4">
            {text({ en: "Remove the domain", de: "Domain entfernen" })}
          </button>
        )}
      </Fold>
    </>
  )
}
