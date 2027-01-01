"use client"

/** The form for a new ticket. */
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"
import { PersonFields } from "./person-fields"
import { TicketChoices } from "./ticket-choices"

export const NewTicketForm = ({
  handleSubmit, sessionError, name, sessionInfo, email, setEmail, setTicketEmail, category,
  setCategory, priority, setPriority, subject, setSubject, message, setMessage, acceptedPolicies,
  setAcceptedPolicies, canSubmit, submitting, feedback, error,
}: {
  handleSubmit: (event: React.FormEvent) => Promise<void>
  sessionError: string | null
  name: string
  sessionInfo: { name: string; email: string | null; discordId: string }
  email: string
  setEmail: Dispatch<SetStateAction<string>>
  setTicketEmail: Dispatch<SetStateAction<string>>
  category: string
  setCategory: Dispatch<SetStateAction<string>>
  priority: string
  setPriority: Dispatch<SetStateAction<string>>
  subject: string
  setSubject: Dispatch<SetStateAction<string>>
  message: string
  setMessage: Dispatch<SetStateAction<string>>
  acceptedPolicies: boolean
  setAcceptedPolicies: Dispatch<SetStateAction<boolean>>
  canSubmit: boolean
  submitting: boolean
  feedback: string | null
  error: string | null
}) => {
  const tr = useTr()

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
      <div>
        <h2 className="text-2xl font-bold"><T>Submit a ticket</T></h2>
        <p className="text-sm text-foreground/60">
          <T>We usually reply within 2 working days; requests about paid plans are answered first.</T>
        </p>
      </div>
      <div className="grid gap-4">
        {sessionError && (
          <p className="text-sm text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-2 rounded-lg"><T>{sessionError}</T></p>
        )}
        <PersonFields name={name} sessionInfo={sessionInfo} email={email} setEmail={setEmail} setTicketEmail={setTicketEmail} />
        <TicketChoices category={category} setCategory={setCategory} priority={priority} setPriority={setPriority} />
        <input aria-label={tr("Ticket title (optional)")}
          type="text"
          placeholder={tr("Ticket title (optional)")}
          className="w-full rounded-lg border border-border/60 bg-card px-3 py-2"
          value={subject}
          onChange={(e) => setSubject(e.target.value)} />
        <textarea aria-label={tr("Describe your question or issue")}
          placeholder={tr("Describe your question or issue")}
          className="w-full rounded-lg border border-border/60 bg-card px-3 py-2 min-h-[150px]"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          required />
      </div>
      <label className="flex items-start gap-3 border border-border/60 bg-card px-4 py-3 text-sm text-foreground/70 rounded-lg">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 rounded border-border/60 bg-background text-primary focus:ring-primary/30"
          checked={acceptedPolicies}
          onChange={(event) => setAcceptedPolicies(event.target.checked)}
          required />
        <span>
          <T>I agree to the{" "}</T>
          <a href="/terms" className="text-primary underline-offset-2 hover:underline">
            <T>Terms of service</T>
          </a><T>{" "}
            and{" "}</T>
          <a href="/privacy" className="text-primary underline-offset-2 hover:underline">
            <T>Privacy policy</T>
          </a>
          .
        </span>
      </label>
      <button
        type="submit"
        disabled={!canSubmit || submitting}
        className="btn btn-sm btn-flow disabled:opacity-60"
      >
        <T>{submitting ? "Submitting..." : "Create ticket"}</T>
      </button>
      {feedback && <p role="status" className="text-sm text-primary">{feedback}</p>}
      {error && <p role="alert" className="text-sm text-destructive"><T>{error}</T></p>}
    </form>
  )
}
