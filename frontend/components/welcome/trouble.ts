/** What can go wrong. */
import { ApiError } from "@/lib/api-client"

export type Trouble = "missing" | "offline" | "no-access" | "signed-out"

export const troubleOf = (error: unknown): Trouble => {
  if (!(error instanceof ApiError)) return "offline"
  if (error.status === 401) return "signed-out"
  if (error.message === "guild_not_accessible") return "no-access"
  return error.message === "bot_not_on_server" ? "missing" : "offline"
}
