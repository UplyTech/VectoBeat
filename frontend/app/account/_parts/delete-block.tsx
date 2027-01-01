"use client"

/** Deletes the account. */
import { useText } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"
import { Block } from "@/components/panel/ui"
import { T } from "@/components/site/t"

export const DeleteBlock = ({
  setDeleteOpen, setDeleteError, deleteOpen, deleteConfirmText, setDeleteConfirmText,
  deleteError, handleDeleteAccount, deletingAccount,
}: {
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
    <Block
      title={text({ en: "Delete the account", de: "Konto löschen" })}
      actions={<button type="button" onClick={() => (setDeleteOpen((open) => !open), setDeleteError(null))} aria-expanded={deleteOpen} aria-controls="account-delete-panel" className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">
        <T>Delete my account</T>
      </button>}
    >
      {deleteOpen && (
        <div id="account-delete-panel" className="grid max-w-[70ch] gap-4">
          <p className="text-foreground/80">
            <T>This deletes your profile, settings, sessions, linked accounts, blog comments, forum posts and newsletter sign-ups under your contact or Discord email. Forum threads that others replied to stay without your name.</T>
          </p>
          <p className="text-foreground/80">
            <T>Contract data and invoices are kept for the legal retention periods, support tickets and moderation records until their deletion periods (see the privacy policy). Cancel a running paid plan first.</T>
          </p>
          <label htmlFor="account-delete-confirm" className="grid gap-1.5 font-medium">
            <T>Type DELETE to confirm</T>
            <input id="account-delete-confirm" type="text" autoComplete="off" value={deleteConfirmText} onChange={(event) => setDeleteConfirmText(event.target.value)} className="field max-w-xs" />
          </label>
          {deleteError && (
            <p className="font-medium text-red-400" role="alert">
              <T>{deleteError}</T>
            </p>
          )}
          <button type="button" onClick={() => void handleDeleteAccount()} disabled={deleteConfirmText !== "DELETE" || deletingAccount} className="btn justify-self-start bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
            <T>{deletingAccount ? "Deleting..." : "Delete my account permanently"}</T>
          </button>
        </div>
      )}
    </Block>
  )
}
