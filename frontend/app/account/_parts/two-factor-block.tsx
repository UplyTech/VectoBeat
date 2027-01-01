"use client"

/** The second step and its codes. */
import { useText } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"
import { CodeForm } from "@/components/account/code-form"
import { SettingRow } from "@/components/panel/feature-settings"
import { Block, Switch } from "@/components/panel/ui"
import { T } from "@/components/site/t"
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"

export const TwoFactorBlock = ({
  security, setTurningOff, turningOff, appRouter, formData, securitySaving, handleTwoFactorOff,
  backupCodes, handleDownloadBackupCodes, setRenewingCodes, renewingCodes, backupCodesLoading,
  handleRegenerateBackupCodes, backupCodesError, handleSecurityUpdate,
}: {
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
}) => {
  const text = useText()

  return (
    <Block title={text({ en: "Sign-in with a second step", de: "Anmeldung mit zweitem Schritt" })}>
      <SettingRow
        id="two-factor"
        label={security.twoFactorEnabled ? text({ en: "It is on", de: "Ist eingeschaltet" }) : text({ en: "It is off", de: "Ist ausgeschaltet" })}
        description={text({ en: "After signing in with Discord we ask for a 6-digit code from an app on your phone.", de: "Nach der Anmeldung mit Discord fragen wir nach einem 6-stelligen Code aus einer App auf deinem Handy." })}
      >
        {security.twoFactorEnabled ? (
          <button aria-describedby="two-factor-hint" type="button" onClick={() => setTurningOff((open) => !open)} aria-expanded={turningOff} className="btn btn-line">{text({ en: "Switch off", de: "Ausschalten" })}</button>
        ) : (
          <button aria-describedby="two-factor-hint" type="button" onClick={() => appRouter.push(`/two-factor?mode=setup&username=${encodeURIComponent(formData.username || "VectoBeat")}`)} className="btn btn-flow">{text({ en: "Set it up", de: "Einrichten" })}</button>
        )}
      </SettingRow>
      {security.twoFactorSetupRequired && !security.twoFactorEnabled && <p className="text-amber-300">{text({ en: "It was switched off because the setup was not finished. Please set it up again.", de: "Er wurde ausgeschaltet, weil die Einrichtung nicht fertig war. Bitte richte ihn noch einmal ein." })}</p>}
      {security.twoFactorEnabled && turningOff && (
        <CodeForm button={text({ en: "Switch off now", de: "Jetzt ausschalten" })} busy={securitySaving} onCode={(code) => void handleTwoFactorOff(code)} onCancel={() => setTurningOff(false)} />
      )}
      <SettingRow id="backup-codes" label={text({ en: "Spare codes", de: "Ersatzcodes" })} description={text({ en: `${security.backupCodesRemaining} left. They help when you do not have your phone.`, de: `Noch ${security.backupCodesRemaining} übrig. Sie helfen, wenn du dein Handy nicht hast.` })}>
        <span className="flex flex-wrap gap-2">
          {backupCodes.length > 0 && <button type="button" onClick={handleDownloadBackupCodes} className="btn btn-sm btn-line">{text({ en: "Save as a file", de: "Als Datei sichern" })}</button>}
          <button aria-describedby="backup-codes-hint" type="button" onClick={() => setRenewingCodes((open) => !open)} aria-expanded={renewingCodes} disabled={backupCodesLoading} className="btn btn-sm btn-line disabled:opacity-60">{text({ en: "Create new ones", de: "Neue erstellen" })}</button>
        </span>
      </SettingRow>
      {renewingCodes && (
        <CodeForm
          hint={text({ en: "The spare codes you have now stop working at once.", de: "Deine jetzigen Ersatzcodes gelten dann sofort nicht mehr." })}
          button={text({ en: "Create new codes", de: "Neue Codes erstellen" })}
          busy={backupCodesLoading}
          onCode={(code) => void handleRegenerateBackupCodes(code)}
          onCancel={() => setRenewingCodes(false)} />
      )}
      {backupCodesError && <p role="alert" className="mt-3 text-amber-300"><T>{backupCodesError}</T></p>}
      {backupCodes.length > 0 && (
        <div role="status" className="mt-4">
          <p className="text-foreground/75">{text({ en: "These codes are shown only now. Every code works once, older ones no longer work.", de: "Diese Codes siehst du nur jetzt. Jeder gilt einmal, ältere gelten nicht mehr." })}</p>
          <ul className="mt-3 grid gap-x-8 gap-y-1 font-mono sm:grid-cols-2">
            {backupCodes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
        </div>
      )}
      <SettingRow id="login-alerts" label={text({ en: "Mail after wrong codes", de: "Mail nach falschen Codes" })} description={text({ en: "When someone enters several wrong codes in a row for your account.", de: "Wenn jemand für dein Konto mehrmals hintereinander falsche Codes eingibt." })}>
        <Switch id="login-alerts" describedBy="login-alerts-hint" checked={security.loginAlerts} onChange={(loginAlerts) => void handleSecurityUpdate({ loginAlerts })} label={text({ en: "Mail after wrong codes", de: "Mail nach falschen Codes" })} />
      </SettingRow>
    </Block>
  )
}
