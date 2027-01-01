/** Services and their addresses. */
import fs from "fs/promises"
import path from "path"
import dotenv from "dotenv"

export type Service = { label: string; key: string; url?: string | null; status: "online" | "offline" | "missing" }

export const SERVICE_KEYS: Array<{ label: string; key: string; envKey: string }> = [
  { label: "Database", key: "DATABASE_URL", envKey: "DATABASE_URL" },
  { label: "Redis", key: "REDIS_URL", envKey: "REDIS_URL" },
  { label: "Cache", key: "CACHE_URL", envKey: "CACHE_URL" },
  { label: "Upstash REST", key: "UPSTASH_REDIS_REST_URL", envKey: "UPSTASH_REDIS_REST_URL" },
  { label: "Upstash WS", key: "UPSTASH_REDIS_WS_URL", envKey: "UPSTASH_REDIS_WS_URL" },
  { label: "Status API", key: "BOT_STATUS_API_URL", envKey: "BOT_STATUS_API_URL" },
  { label: "Server settings", key: "SERVER_SETTINGS_API_URL", envKey: "SERVER_SETTINGS_API_URL" },
  { label: "Queue sync", key: "QUEUE_SYNC_ENDPOINT", envKey: "QUEUE_SYNC_ENDPOINT" },
  { label: "Telemetry", key: "TELEMETRY_INGEST_URL", envKey: "TELEMETRY_INGEST_URL" },
]

export const BOT_ENV_KEYS = new Set([
  "DATABASE_URL",
  "REDIS_URL",
  "CACHE_URL",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_WS_URL",
  "QUEUE_SYNC_API_KEY",
  "QUEUE_SYNC_ENDPOINT",
])

const getEnvCandidates = (target: "frontend" | "bot") =>
  target === "bot"
    ? [
      path.resolve(process.cwd(), "../bot/.env"),
      path.resolve(process.cwd(), "../.env"),
      path.resolve(process.cwd(), "../bot/.env.development"),
      path.resolve(process.cwd(), "../bot/.env.local"),
    ]
    : [
      path.resolve(process.cwd(), ".env"),
      path.resolve(process.cwd(), "../.env"),
      path.resolve(process.cwd(), ".env.development"),
      path.resolve(process.cwd(), ".env.local"),
    ]

export const readEnvFile = async (target: "frontend" | "bot") => {
  const candidates = getEnvCandidates(target)
  for (const envPath of candidates) {
    try {
      const raw = await fs.readFile(envPath, "utf8")
      return dotenv.parse(raw)
    } catch {
      continue
    }
  }
  return {}
}

/** Addresses can carry a user name and a password (mysql://user:password@host), so only the host leaves the server. */
export const hostOf = (address: string) => {
  try {
    return new URL(address).host || null
  } catch {
    return null
  }
}

export const getServiceAuthHeaderKey = (envKey: string) => {
  if (envKey === "BOT_STATUS_API_URL") return "BOT_STATUS_API_KEY"
  if (envKey === "SERVER_SETTINGS_API_URL") return "SERVER_SETTINGS_API_KEY"
  if (envKey === "QUEUE_SYNC_ENDPOINT") return "QUEUE_SYNC_API_KEY"
  if (envKey === "TELEMETRY_INGEST_URL") return "QUEUE_TELEMETRY_API_KEY"
  return null
}
