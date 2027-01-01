"use client"

/** The code from the app. */
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"

export const CodeStep = ({ error, code, setCode, isSetupMode, handleVerify, status }: {
  error: string | null
  code: string
  setCode: Dispatch<SetStateAction<string>>
  isSetupMode: boolean
  handleVerify: () => Promise<void>
  status: "idle" | "verifying"
}) => {
  const tr = useTr()

  return (
    <div className="space-y-4 mb-8">
      <div>
        <p className="text-sm font-semibold mb-2"><T>Enter verification code</T></p>
        <input aria-label={tr("Enter verification code")}
          aria-describedby={error ? "two-factor-error" : undefined}
          type="text"
          value={code}
          onChange={(e) => setCode(
            isSetupMode
              ? e.target.value.replace(/\D/g, "").slice(0, 6)
              : e.target.value.replace(/[^0-9a-fA-F-]/g, "").toUpperCase().slice(0, 11)
          )}
          className="field max-w-xs text-center font-mono text-2xl tracking-[0.3em]"
          inputMode={isSetupMode ? "numeric" : "text"}
          autoComplete="one-time-code"
          placeholder="000000" />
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
  )
}
