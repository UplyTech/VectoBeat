"use client"

/** Page: security. */
import type { Dispatch, SetStateAction } from "react"
import { SettingsLoading } from "@/components/panel/feature-settings"
import { T } from "@/components/site/t"
import { AccountLoginEvents } from "@/components/account-login-events"
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"
import type { ActiveSessionState } from "./types"
import { TwoFactorBlock } from "./two-factor-block"
import { SessionsBlock } from "./sessions-block"

export const SecurityTab = ({
  securityError, securityLoading, security, setTurningOff, turningOff, appRouter, formData,
  securitySaving, handleTwoFactorOff, backupCodes, handleDownloadBackupCodes, setRenewingCodes,
  renewingCodes, backupCodesLoading, handleRegenerateBackupCodes, backupCodesError,
  handleSecurityUpdate, sessionsError, sessionsLoading, sessions, currentSessionId,
  handleSessionRevoke, authToken,
}: {
  securityError: string | null
  securityLoading: boolean
  security: { twoFactorEnabled: boolean; twoFactorSetupRequired: boolean; loginAlerts: boolean; backupCodesRemaining: number; activeSessions: number; lastPasswordChange: string | null }
  setTurningOff: Dispatch<SetStateAction<boolean>>
  turningOff: boolean
  appRouter: AppRouterInstance
  formData: { email: string; username: string; phone: string; discordId: string }
  securitySaving: boolean
  handleTwoFactorOff: (code: string) => Promise<void>
  backupCodes: string[]
  handleDownloadBackupCodes: () => void
  setRenewingCodes: Dispatch<SetStateAction<boolean>>
  renewingCodes: boolean
  backupCodesLoading: boolean
  handleRegenerateBackupCodes: (code: string) => Promise<void>
  backupCodesError: string | null
  handleSecurityUpdate: (updates: { loginAlerts: boolean }, undoable?: boolean) => Promise<void>
  sessionsError: string | null
  sessionsLoading: boolean
  sessions: ActiveSessionState[]
  currentSessionId: string | null
  handleSessionRevoke: (sessionId: string) => Promise<void>
  authToken: string | null
}) => (
  <>
    {securityError && <p role="alert" className="text-amber-300"><T>{securityError}</T></p>}
    {securityLoading ? (
      <SettingsLoading />
    ) : (
      <>
        <TwoFactorBlock
          {...{
            security, setTurningOff, turningOff, appRouter, formData, securitySaving,
            handleTwoFactorOff, backupCodes, handleDownloadBackupCodes, setRenewingCodes,
            renewingCodes, backupCodesLoading, handleRegenerateBackupCodes, backupCodesError,
            handleSecurityUpdate,
          }} />
        <SessionsBlock {...{ sessionsError, sessionsLoading, sessions, currentSessionId, handleSessionRevoke }} />
        <AccountLoginEvents discordId={formData.discordId} authToken={authToken} />
      </>
    )}
  </>
)
