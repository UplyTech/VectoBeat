"use client"

/** Name and mail of the person. */
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"

export const PersonFields = ({ name, sessionInfo, email, setEmail, setTicketEmail }: {
  name: string
  sessionInfo: { name: string; email: string | null; discordId: string }
  email: string
  setEmail: Dispatch<SetStateAction<string>>
  setTicketEmail: Dispatch<SetStateAction<string>>
}) => {
  const tr = useTr()

  return (
    <div className="rounded-lg border border-border/60 bg-card px-3 py-3 text-sm text-left space-y-1">
      <p className="text-foreground/60"><T>Signed in as</T></p>
      <p className="font-semibold text-foreground">{name}</p>
      {sessionInfo.email ? (
        <p className="text-foreground/70 text-sm">{sessionInfo.email}</p>
      ) : (
        <div className="space-y-1">
          <p className="text-sm text-foreground/60"><T>Provide an email so we can follow up about your ticket.</T></p>
          <input aria-label={tr("Email")} autoComplete="email"
            type="email"
            placeholder="your@email.com"
            className="w-full border border-border/60 bg-background/80 px-3 py-2 text-sm rounded-lg"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setTicketEmail(e.target.value)
            } }
            required />
        </div>
      )}
    </div>
  )
}
