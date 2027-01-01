"use client"

/** Page: privacy and own data. */
import { useText } from "@/lib/ui-language"
import type { Dispatch, SetStateAction, JSX } from "react"
import { MyStats } from "@/components/panel/my-stats"
import { MyGreeting } from "@/components/account/my-greeting"
import { SettingRow, SettingsLoading } from "@/components/panel/feature-settings"
import { Block, Switch } from "@/components/panel/ui"
import { T } from "@/components/site/t"
import type { PrivacyState } from "./types"
import { DeleteBlock } from "./delete-block"

export const PrivacyTab = ({
  privacyError, privacyLoading, publicRow, privacy, handlePrivacyToggle, handleDownloadData,
  downloadingData, setDeleteOpen, setDeleteError, deleteOpen, deleteConfirmText, setDeleteConfirmText,
  deleteError, handleDeleteAccount, deletingAccount,
}: {
  privacyError: string | null
  privacyLoading: boolean
  publicRow: (id: string) => JSX.Element
  privacy: { profilePublic: boolean; searchVisibility: boolean; analyticsOptIn: boolean }
  handlePrivacyToggle: (key: keyof PrivacyState, value: boolean, undoable?: boolean) => Promise<void>
  handleDownloadData: (format?: "pdf" | "json") => Promise<void>
  downloadingData: boolean
  setDeleteOpen: Dispatch<SetStateAction<boolean>>
  setDeleteError: Dispatch<SetStateAction<string | null>>
  deleteOpen: boolean
  deleteConfirmText: string
  setDeleteConfirmText: Dispatch<SetStateAction<string>>
  deleteError: string | null
  handleDeleteAccount: () => Promise<void>
  deletingAccount: boolean
}) => {
  const text = useText()

  return (
    <>
      <Block title={text({ en: "Music statistics", de: "Musik-Statistik" })}>
        <MyStats />
      </Block>
      <MyGreeting />
      {privacyError && <p role="alert" className="text-amber-300"><T>{privacyError}</T></p>}
      {privacyLoading ? (
        <SettingsLoading />
      ) : (
        <Block title={text({ en: "What others see and what we count", de: "Was andere sehen und was wir zählen" })}>
          {publicRow("privacy-public")}
          <SettingRow id="audience" label={text({ en: "Count page views", de: "Seitenaufrufe zählen" })} description={text({ en: "On our own server. Instead of your IP address we store a pseudonymous value. Nobody else gets it.", de: "Auf unserem eigenen Server. Statt deiner IP-Adresse speichern wir einen pseudonymen Wert. Niemand sonst bekommt ihn." })}>
            <Switch id="audience" describedBy="audience-hint" checked={privacy.analyticsOptIn} onChange={(value) => void handlePrivacyToggle("analyticsOptIn", value)} label={text({ en: "Count page views", de: "Seitenaufrufe zählen" })} />
          </SettingRow>
        </Block>
      )}
      <Block title={text({ en: "Take your data with you", de: "Deine Daten mitnehmen" })} note={text({ en: "Everything we have stored about you.", de: "Alles, was wir über dich gespeichert haben." })}>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => void handleDownloadData("pdf")} disabled={downloadingData} className="btn btn-line disabled:opacity-60">{text({ en: "To read (PDF)", de: "Zum Lesen (PDF)" })}</button>
          <button type="button" onClick={() => void handleDownloadData("json")} disabled={downloadingData} className="btn btn-line disabled:opacity-60">{text({ en: "For programs (JSON)", de: "Für Programme (JSON)" })}</button>
        </div>
      </Block>
      <DeleteBlock
        {...{
          setDeleteOpen, setDeleteError, deleteOpen, deleteConfirmText, setDeleteConfirmText,
          deleteError, handleDeleteAccount, deletingAccount,
        }} />
    </>
  )
}
