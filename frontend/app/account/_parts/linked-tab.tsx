"use client"

/** Page: linked accounts. */
import { useText } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"
import { MusicServices } from "@/components/account/music-services"
import { UplytechAccount } from "@/components/account/uplytech-account"
import { CopyLink } from "@/components/panel/copy-link"
import { SettingRow } from "@/components/panel/feature-settings"
import { Block } from "@/components/panel/ui"
import type { LinkedProviderDefinition } from "./types"
import { LinkedBlock } from "./linked-block"

export const LinkedTab = ({
  formData, linkedAccountsError, linkedAccountsLoading, linkedAccounts, handleRemoveLinkedAccount,
  handleAddLinkedAccount, linkedAccountForm, setLinkedAccountForm, activeLinkedProvider,
  linkedAccountSaving,
}: {
  formData: { email: string; username: string; phone: string; discordId: string }
  linkedAccountsError: string | null
  linkedAccountsLoading: boolean
  linkedAccounts: { id: string; provider: string; handle: string; createdAt: string }[]
  handleRemoveLinkedAccount: (accountId: string) => Promise<void>
  handleAddLinkedAccount: (event: React.FormEvent<HTMLFormElement>) => Promise<void>
  linkedAccountForm: { provider: string; handle: string }
  setLinkedAccountForm: Dispatch<SetStateAction<{ provider: string; handle: string; }>>
  activeLinkedProvider: LinkedProviderDefinition
  linkedAccountSaving: boolean
}) => {
  const text = useText()

  return (
    <>
      <MusicServices />
      <UplytechAccount />
      <Block title={text({ en: "Your Discord account", de: "Dein Discord-Konto" })}>
        <SettingRow id="discord-id" label={text({ en: "User ID", de: "Nutzer-ID" })} description={text({ en: "Our support asks for it sometimes.", de: "Danach fragt manchmal unser Support." })}>
          <CopyLink content={formData.discordId ?? ""} label={text({ en: "Copy ID", de: "ID kopieren" })} />
        </SettingRow>
      </Block>
      <LinkedBlock
        {...{
          linkedAccountsError, linkedAccountsLoading, linkedAccounts, handleRemoveLinkedAccount,
          handleAddLinkedAccount, linkedAccountForm, setLinkedAccountForm, activeLinkedProvider,
          linkedAccountSaving,
        }} />
    </>
  )
}
