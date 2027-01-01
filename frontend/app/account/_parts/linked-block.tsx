"use client"

/** Accounts of other services. */
import { useText, useTr } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"
import { Block } from "@/components/panel/ui"
import { T } from "@/components/site/t"
import { Link2 as LinkIcon } from "lucide-react"
import type { LinkedProviderDefinition } from "./types"
import { LINKED_ACCOUNT_PROVIDERS, formatProviderLabel } from "./providers"

export const LinkedBlock = ({
  linkedAccountsError, linkedAccountsLoading, linkedAccounts, handleRemoveLinkedAccount,
  handleAddLinkedAccount, linkedAccountForm, setLinkedAccountForm, activeLinkedProvider,
  linkedAccountSaving,
}: {
  linkedAccountsError: string | null
  linkedAccountsLoading: boolean
  linkedAccounts: { id: string; provider: string; handle: string; createdAt: string }[]
  handleRemoveLinkedAccount: (accountId: string) => Promise<void>
  handleAddLinkedAccount: (event: React.FormEvent<HTMLFormElement>) => Promise<void>
  linkedAccountForm: { provider: string; handle: string }
  setLinkedAccountForm: Dispatch<SetStateAction<{ provider: string; handle: string }>>
  activeLinkedProvider: LinkedProviderDefinition
  linkedAccountSaving: boolean
}) => {
  const text = useText()
  const tr = useTr()

  return (
    <Block title={text({ en: "Your accounts elsewhere", de: "Deine Konten anderswo" })} note={text({ en: "They appear on your public page, if it is switched on.", de: "Sie stehen auf deiner öffentlichen Seite, wenn sie eingeschaltet ist." })}>
      {linkedAccountsError && <p role="alert" className="mb-3 text-amber-300"><T>{linkedAccountsError}</T></p>}
      {linkedAccountsLoading ? <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p> : linkedAccounts.length === 0 && <p className="text-foreground/65">{text({ en: "None yet.", de: "Noch keine." })}</p>}
      <ul>
        {linkedAccounts.map((account) => {
          const provider = LINKED_ACCOUNT_PROVIDERS.find((entry) => entry.value === account.provider)
          const ProviderIcon = provider?.icon ?? LinkIcon
          const name = provider?.label ?? formatProviderLabel(account.provider)
          return (
            <li key={account.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/70 py-3.5 first:pt-0">
              <ProviderIcon className="size-5 shrink-0 text-foreground/70" />
              <span className="min-w-0 flex-1 basis-48">
                <span className="block font-semibold"><T>{name}</T></span>
                {/^https?:\/\//i.test(account.handle) ? (
                  <a href={account.handle} target="_blank" rel="noreferrer" className="break-all text-primary underline underline-offset-4">{account.handle}</a>
                ) : (
                  <span className="break-all text-foreground/65">@{account.handle}</span>
                )}
              </span>
              <button type="button" onClick={() => void handleRemoveLinkedAccount(account.id)} aria-label={text({ en: `Remove ${name}`, de: `${name} entfernen` })} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">{text({ en: "Remove", de: "Entfernen" })}</button>
            </li>
          )
        })}
      </ul>
      <form onSubmit={handleAddLinkedAccount} className="mt-5 grid items-end gap-3 md:grid-cols-[minmax(0,200px)_minmax(0,1fr)_auto]">
        <label className="grid gap-1.5 font-medium">
          {text({ en: "Service", de: "Dienst" })}
          <select value={linkedAccountForm.provider} onChange={(event) => setLinkedAccountForm((prev) => ({ ...prev, provider: event.target.value }))} className="field">
            {LINKED_ACCOUNT_PROVIDERS.map((provider) => (
              <option key={provider.value} value={provider.value}>
                {tr(provider.label)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 font-medium">
          {text({ en: "Name or address of your page there", de: "Name oder Adresse deiner Seite dort" })}
          <input value={linkedAccountForm.handle} onChange={(event) => setLinkedAccountForm((prev) => ({ ...prev, handle: event.target.value }))} placeholder={tr(activeLinkedProvider?.placeholder ?? "Profile URL or handle")} className="field" />
        </label>
        <button type="submit" disabled={linkedAccountSaving || !linkedAccountForm.handle.trim()} className="btn btn-flow disabled:opacity-60">{text({ en: "Add", de: "Hinzufügen" })}</button>
      </form>
    </Block>
  )
}
