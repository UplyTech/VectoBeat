"use client"

/** Asks to sign in. */
import { T } from "@/components/site/t"

export const AskToSignIn = ({ loginUrl }: { loginUrl: string | null }) => (
  <div className="rounded-lg border border-border/50 bg-card p-6 text-center text-foreground/70 space-y-4">
    <p className="text-lg font-semibold"><T>Please sign in with Discord to access the Support Desk.</T></p>
    <p className="text-sm text-foreground/60">
      <T>Tickets are tied to your Discord identity so our team can verify ownership and keep your data secure.</T>
    </p>
    <div className="flex justify-center">
      <a
        href={loginUrl ?? "/api/auth/discord/login"}
        className="btn btn-flow"
      >
        <T>Sign in with Discord</T>
      </a>
    </div>
  </div>
)
