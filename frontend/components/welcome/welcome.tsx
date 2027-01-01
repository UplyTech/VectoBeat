"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Frame, Notice } from "./parts"
import { apiClient } from "@/lib/api-client"
import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useText } from "@/lib/ui-language"
import { headers, pathFor, type User, type Session } from "./requests"
import { SignIn, Pick } from "./pick"
import { Setup } from "./setup"

export function Welcome({ guild }: { guild: string | null }) {
  const text = useText()
  const router = useRouter()
  const [user, setUser] = useState<User | "loading" | "signed-out">("loading")
  const [guildId, setGuildId] = useState(guild)

  const loadUser = useCallback(async (): Promise<User | null> => {
    adoptLoginFromUrl()
    const session = await apiClient<Session>("/api/verify-session", { headers: headers(), credentials: "include", cache: "no-store" }).catch((): Session => ({}))
    if (session.requiresTwoFactor) {
      router.push(`/two-factor?${new URLSearchParams({ context: "login", username: session.username ?? "", user_id: session.id ?? "", next: pathFor(guild) })}`)
      return null
    }
    const next = session.authenticated && session.id ? { id: session.id, servers: (session.guilds ?? []).filter((server) => server.isAdmin) } : null
    setUser(next ?? "signed-out")
    return next
  }, [guild, router])

  const choose = useCallback((id: string) => {
    window.history.replaceState(window.history.state, "", pathFor(id))
    setGuildId(id)
  }, [])

  useEffect(() => {
    void loadUser().then((next) => {
      if (!next) return
      const ready = next.servers.filter((server) => server.hasBot)
      if (guild) choose(guild)
      else if (ready.length === 1) choose(ready[0].id)
    })
  }, [choose, guild, loadUser])

  if (user === "loading") {
    return (
      <Frame>
        <p role="status" className="my-auto text-lg text-foreground/70">
          {text({ en: "One moment …", de: "Einen Moment …" })}
        </p>
      </Frame>
    )
  }
  if (user === "signed-out") {
    return (
      <Frame>
        <Notice title={text({ en: "Five questions, then music.", de: "Fünf Fragen, dann läuft Musik." })} actions={<SignIn guildId={guildId} />}>
          {text({ en: "Sign in with Discord first, so that we know which server is yours. Then you come right back here.", de: "Melde dich zuerst mit Discord an, damit wir wissen, welcher Server deiner ist. Danach landest du gleich wieder hier." })}
        </Notice>
      </Frame>
    )
  }
  if (!guildId) return <Pick servers={user.servers.filter((server) => server.hasBot)} onPick={choose} onAgain={() => void loadUser()} />
  return <Setup key={guildId} guildId={guildId} discordId={user.id} name={user.servers.find((server) => server.id === guildId)?.name} />
}
