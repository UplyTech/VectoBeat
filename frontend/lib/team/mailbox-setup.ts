/** The mailbox of the team. */
import { settingsEnv } from "@/lib/settings"

/** The support mailbox: fetched by IMAP, stored, never changed there. */
const NAMES = ["SUPPORT_IMAP_HOST", "SUPPORT_IMAP_USER", "SUPPORT_IMAP_PASSWORD"] as const

export const mailboxSetup = (env: Record<string, string | undefined> = settingsEnv()) => {
  const missing = NAMES.filter((name) => !env[name]?.trim())
  if (missing.length) return { ready: false as const, missing: [...missing] }
  const port = Number(env.SUPPORT_IMAP_PORT) || 993
  return { ready: true as const, host: env.SUPPORT_IMAP_HOST!.trim(), port, secure: port !== 143, user: env.SUPPORT_IMAP_USER!.trim(), password: env.SUPPORT_IMAP_PASSWORD! }
}

export const MAIL_LIMITS = { mailBytes: 25 * 1024 * 1024, files: 10, htmlLength: 500_000, textLength: 200_000, perRun: 50, firstDays: 30 }
