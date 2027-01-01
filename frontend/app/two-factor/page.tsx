"use client"

import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import { Suspense, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { totpQrDataUrl } from "@/lib/totp-qr"
import { useTwoFactorCheck } from "./_parts/use-two-factor-check"
import { SecretStep } from "./_parts/secret-step"
import { CodeStep } from "./_parts/code-step"

function TwoFactorSetupContent() {
  const tr = useTr()
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = (searchParams?.get("mode") || "verify").toLowerCase()
  const contextParam = (searchParams?.get("context") || "login").toLowerCase()
  const isSetupMode = modeParam === "setup"
  const showCodeInput = isSetupMode || contextParam === "login"
  const [secret, setSecret] = useState<string | null>(null)
  const { otpauth, error, code, setCode, handleVerify, status } = useTwoFactorCheck({ searchParams, router, isSetupMode, setSecret })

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
              <SecretStep qrImage={qrImage} secret={secret} />
            )
          ) : (
            null
          )}

          {showCodeInput ? (
            <CodeStep error={error} code={code} setCode={setCode} isSetupMode={isSetupMode} handleVerify={handleVerify} status={status} />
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
