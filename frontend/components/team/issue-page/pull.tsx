"use client"

/** A change in the code and its checks. */
import { Check, CircleSlash, Clock, X } from "lucide-react"
import type { CheckResult, IssueDetail } from "@/lib/team/github"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { Heading, SureButton, useTeamAction } from "../parts"

const CHECKS: Record<CheckResult, { words: Words; Icon: typeof Check; className: string }> = {
  good: { words: { en: "passed", de: "bestanden" }, Icon: Check, className: "text-emerald-400" },
  bad: { words: { en: "failed", de: "fehlgeschlagen" }, Icon: X, className: "text-red-400" },
  running: { words: { en: "still running", de: "läuft noch" }, Icon: Clock, className: "text-amber-300" },
  skipped: { words: { en: "skipped", de: "übersprungen" }, Icon: CircleSlash, className: "text-foreground/50" },
}

export function Pull({ issue, pull, reload, mayMerge }: { issue: IssueDetail; pull: NonNullable<IssueDetail["pull"]>; reload: () => Promise<void>; mayMerge: boolean }) {
  const text = useText()
  const { run, busy } = useTeamAction()
  const green = pull.checksKnown && pull.checks.length > 0 && pull.checks.every((check) => check.result === "good" || check.result === "skipped")
  const merge = async () => {
    await run(`/api/team/github/${issue.number}/merge`, "POST", { sha: pull.sha, sure: true }, text({ en: `Taken over into ${pull.into}`, de: `In ${pull.into} übernommen` }))
    // Also after a refusal: the reason is usually that something has changed.
    await reload()
  }
  return (
    <section className="mt-10">
      <Heading>{text({ en: "Checks", de: "Prüfungen" })}</Heading>
      <p className="text-foreground/75">
        {text({
          en: `${pull.files === 1 ? "1 file" : `${pull.files} files`}, ${pull.added} lines more and ${pull.removed} fewer, from ${pull.from} into ${pull.into}.`,
          de: `${pull.files === 1 ? "1 Datei" : `${pull.files} Dateien`}, ${pull.added} Zeilen dazu und ${pull.removed} weg, von ${pull.from} nach ${pull.into}.`,
        })}
      </p>
      {!pull.checksKnown && <p className="mt-2 text-amber-300">{text({ en: "The results could not be read. The access key may lack the right to read checks.", de: "Die Ergebnisse ließen sich nicht lesen. Vielleicht fehlt dem Zugangsschlüssel das Recht, Prüfungen zu lesen." })}</p>}
      {pull.checksKnown && pull.checks.length === 0 && <p className="mt-2 text-foreground/60">{text({ en: "No check has run for this change.", de: "Für diese Änderung ist keine Prüfung gelaufen." })}</p>}
      <ul className="mt-3">
        {pull.checks.map((check, index) => {
          const { words, Icon, className } = CHECKS[check.result]
          return (
            <li key={index} className="flex items-center gap-3 border-t border-border/70 py-2.5">
              <Icon aria-hidden size={18} className={cn("shrink-0", className)} />
              <span className="min-w-0 flex-1 break-words">{check.link ? <a href={check.link} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">{check.name}</a> : check.name}</span>
              <span className="text-foreground/65">{text(words)}</span>
            </li>
          )
        })}
      </ul>
      {issue.open && pull.fits === false && <p className="mt-4 text-amber-300">{text({ en: "This change contradicts the current code. That has to be solved on GitHub first.", de: "Diese Änderung widerspricht dem aktuellen Code. Das muss zuerst auf GitHub gelöst werden." })}</p>}
      {issue.open && !pull.draft && mayMerge && pull.fits !== false && (
        <div className="mt-5">
          <SureButton
            disabled={busy}
            className="btn btn-flow"
            question={green ? text({ en: `Take over into ${pull.into}?`, de: `In ${pull.into} übernehmen?` }) : text({ en: `Not every check has passed. Take over into ${pull.into} anyway?`, de: `Nicht alle Prüfungen sind bestanden. Trotzdem in ${pull.into} übernehmen?` })}
            yes={text({ en: "Yes, take over", de: "Ja, übernehmen" })}
            onYes={merge}
          >
            {text({ en: "Take over this change", de: "Änderung übernehmen" })}
          </SureButton>
        </div>
      )}
      {issue.open && !mayMerge && <p className="mt-4 text-foreground/60">{text({ en: "Only the owner takes over changes.", de: "Änderungen übernimmt nur der Besitzer." })}</p>}
    </section>
  )
}
