"use client"

import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Image from "next/image"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { apiClient } from "@/lib/api-client"
import { safePath } from "@/lib/safe-path"
import { totpQrDataUrl } from "@/lib/totp-qr"

function TwoFactorSetupContent() {
  const tr = useTr()
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = (searchParams?.get("mode") || "verify").toLowerCase()
  const contextParam = (searchParams?.get("context") || "login").toLowerCase()
  const isSetupMode = modeParam === "setup"
  const showCodeInput = isSetupMode || contextParam === "login"
  const [secret, setSecret] = useState<string | null>(null)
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
      localStorage.setItem(`two_factor_verified_${discordId}`, Date.now().toString())
      router.push(safePath(searchParams?.get("next")))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.")
    } finally {
      setStatus("idle")
    }
  }

  // Built in the browser; the otpauth URI (with the secret) is not sent anywhere.
  const qrImage = totpQrDataUrl(otpauth)

  return (
    <div className="min-h-screen flex flex-col">
      <Navigation />
      <main className="wrap flex-1 pb-12 pt-28 md:pt-36">
        <div className="mx-auto max-w-2xl">
          <h1 className="mb-4 text-4xl font-extrabold sm:text-6xl">
            <T>{isSetupMode ? "A second lock for your account" : "Your code, please"}</T>
          </h1>
          <p className="mb-8 text-lg text-foreground/75">
            <T>{isSetupMode
              ? "Scan the QR code with your authenticator app, or type in the key. Then enter the 6-digit code it shows."
              : "Open your authenticator app and enter the 6-digit code."}</T>
          </p>

          {error && <p id="two-factor-error" role="alert" className="mb-4 text-sm text-destructive"><T>{error}</T></p>}

          {isSetupMode ? (
            !secret ? (
              <p className="text-sm text-foreground/60"><T>Preparing your 2FA secret...</T></p>
            ) : (
              <div className="grid md:grid-cols-2 gap-6 mb-8">
                <div className="rounded-lg border border-border/50 bg-card flex flex-col items-center p-4">
                  {qrImage ? (
                    <Image src={qrImage} alt={tr("2FA QR")} width={220} height={220} className="w-48 h-48" unoptimized />
                  ) : (
                    <p className="text-sm text-foreground/60"><T>QR code unavailable</T></p>
                  )}
                  <p className="mt-3 text-xs text-foreground/60 text-center">
                    <T>Scan with Google authenticator, Authy, or 1Password</T>
                  </p>
                </div>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-semibold mb-2"><T>Secret key</T></p>
                    <code className="block w-full bg-background border border-border rounded-lg p-3 text-sm break-all">
                      {secret}
                    </code>
                  </div>
                </div>
              </div>
            )
          ) : (
            null
          )}

          {showCodeInput ? (
            <div className="space-y-4 mb-8">
              <div>
                <p className="text-sm font-semibold mb-2"><T>Enter verification code</T></p>
                <input aria-label={tr("Enter verification code")}
                  aria-describedby={error ? "two-factor-error" : undefined}
                  type="text"
                  value={code}
                  onChange={(e) =>
                    setCode(
                      isSetupMode
                        ? e.target.value.replace(/\D/g, "").slice(0, 6)
                        : e.target.value.replace(/[^0-9a-fA-F-]/g, "").toUpperCase().slice(0, 11),
                    )
                  }
                  className="field max-w-xs text-center font-mono text-2xl tracking-[0.3em]"
                  inputMode={isSetupMode ? "numeric" : "text"}
                  autoComplete="one-time-code"
                  placeholder="000000"
                />
                {!isSetupMode && (
                  <p className="mt-2 text-xs text-foreground/60">
                    <T>No access to your app? Enter one of your 10-character backup codes instead. Each works once.</T>
                  </p>
                )}
              </div>
              <button
                onClick={handleVerify}
                disabled={status === "verifying"}
                className="btn btn-lg btn-flow disabled:opacity-60"
              >
                <T>{status === "verifying"
                  ? "Verifying..."
                  : isSetupMode
                    ? "Verify & enable 2FA"
                    : "Verify & continue"}</T>
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-border/50 bg-card mb-8 p-4">
              <p className="text-sm text-foreground/70">
                <T>This session is already verified. Return to your previous screen to continue.</T>
              </p>
            </div>
          )}

          <p className="text-xs text-foreground/60">
            <T>Lost access to your authenticator? Contact support with your Discord ID to reset two-factor authentication.</T>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default function TwoFactorSetupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col">
          <Navigation />
          <div className="flex-1 flex items-center justify-center">
            <p className="text-foreground/60"><T>Preparing two-factor setup...</T></p>
          </div>
          <Footer />
        </div>
      }
    >
      <TwoFactorSetupContent />
    </Suspense>
  )
}
