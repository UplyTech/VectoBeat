import { NextRequest, NextResponse } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { readEnvFile, SERVICE_KEYS, BOT_ENV_KEYS, getServiceAuthHeaderKey, hostOf, type Service } from "./_parts/services"
import { fetchWithTimeout } from "./_parts/asking"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "system", "see", discordId)
  if (!guard.ok) return guard.response

  const [botEnv, frontendEnv] = await Promise.all([readEnvFile("bot"), readEnvFile("frontend")])

  const services: Service[] = await Promise.all(
    SERVICE_KEYS.map(async (service) => {
      const fromBot = BOT_ENV_KEYS.has(service.envKey)
      let envVal = process.env[service.envKey] || null

      if (!envVal) {
        if (fromBot && botEnv[service.envKey]) {
          envVal = botEnv[service.envKey]
        } else if (frontendEnv[service.envKey]) {
          envVal = frontendEnv[service.envKey]
        }
      }

      if (!envVal) return { label: service.label, key: service.key, url: null, status: "missing" }

      // Determine authenticaton header key if applicable
      const authKey = getServiceAuthHeaderKey(service.envKey)
      const envAuth = authKey ? (fromBot ? botEnv[authKey] || process.env[authKey] : frontendEnv[authKey] || process.env[authKey]) : null

      // Build extra headers for specific services
      const extraHeaders: Record<string, string> = {}
      if (service.key === "BOT_STATUS_API_URL" && envAuth) {
        extraHeaders["x-api-key"] = envAuth
        extraHeaders["x-bot-status-api-key"] = envAuth
        extraHeaders["x-status-api-key"] = envAuth
      }

      const online = await fetchWithTimeout(envVal, envAuth || null, extraHeaders)

      return { label: service.label, key: service.key, url: hostOf(envVal), status: online ? "online" : "offline" }
    }),
  )

  return NextResponse.json({ services })
}
