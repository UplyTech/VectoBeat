/** Checks a code, or sets the second step up. */
import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { type Dispatch, type SetStateAction, useEffect, useState } from "react"
import { apiClient } from "@/lib/api-client"
import { safePath } from "@/lib/safe-path"

export const useTwoFactorCheck = ({ searchParams, router, isSetupMode, setSecret }: {
  searchParams: import("next/navigation").ReadonlyURLSearchParams | null
  router: import("next/dist/shared/lib/app-router-context.shared-runtime").AppRouterInstance
  isSetupMode: boolean
  setSecret: Dispatch<SetStateAction<string | null>>
}) => {
  const [otpauth, setOtpauth] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<"idle" | "verifying">("idle")

  useEffect(() => {
    // A fresh login brings only user_id; the session is the HttpOnly cookie (R6-3).
    const { userId: urlUserId } = adoptLoginFromUrl()

    const discordId = localStorage.getItem("discord_user_id") || urlUserId
    const username = searchParams?.get("username") || ""
    if (!discordId) {
      router.push("/")
      return
    }

    if (!isSetupMode) {
      setSecret(null)
      setOtpauth(null)
      return
    }

    const loadSecret = async () => {
      const data = await apiClient<any>(
        `/api/account/security/setup?discordId=${discordId}&username=${encodeURIComponent(username)}`,
        { cache: "no-store" },
      )
      setSecret(data.secret)
      setOtpauth(data.otpauth)
    }

    loadSecret()
  }, [router, searchParams, isSetupMode])

  const handleVerify = async () => {
    setError(null)
    if (!code || code.length < 6) {
      setError(isSetupMode ? "Enter the 6-digit code from your authenticator app." : "Enter the 6-digit code from your authenticator app or a backup code.")
      return
    }

    const discordId = localStorage.getItem("discord_user_id")
    if (!discordId) {
      router.push("/")
      return
    }

    setStatus("verifying")
    try {
      const endpoint = isSetupMode ? "/api/account/security/verify" : "/api/account/security/challenge"
      await apiClient<any>(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId, token: code }),
      })
      router.push(safePath(searchParams?.get("next")))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.")
    } finally {
      setStatus("idle")
    }
  }

  return { otpauth, error, code, setCode, handleVerify, status }
}
