"use client"

/** What needs a restart. */
import { useText } from "@/lib/ui-language"
import { SureButton, useTeamAction } from "@/components/team/parts"

export function Restart({ who, action, keys }: { who: string; action: "restart" | "restart_frontend"; keys: string[] }) {
  const text = useText()
  const { run, busy } = useTeamAction()
  return (
    <section className="mb-6 border-l-2 border-amber-400 pl-5">
      <p className="font-semibold">{who}</p>
      <p className="mt-1 max-w-[64ch] break-words text-foreground/75">{text({ en: "It reads these values only at its start: ", de: "Diese Werte werden nur beim Start gelesen: " })}{keys.join(", ")}.</p>
      <div className="mt-3">
        <SureButton
          disabled={busy}
          question={action === "restart" ? text({ en: "The music pauses everywhere for about a minute. Restart now?", de: "Die Musik macht überall etwa eine Minute Pause. Jetzt neu starten?" }) : text({ en: "Website and Control Panel are gone for a moment. Restart now?", de: "Website und Control Panel sind kurz weg. Jetzt neu starten?" })}
          yes={text({ en: "Restart", de: "Neu starten" })}
          onYes={() => run("/api/admin/bot-control", "POST", { action }, text({ en: "The restart is on its way", de: "Der Neustart läuft" }))}
        >
          {text({ en: "Restart", de: "Neu starten" })}
        </SureButton>
      </div>
    </section>
  )
}
