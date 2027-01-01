"use client"

/** The window for a donation. */
import type { Dispatch, SetStateAction } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { FooterText } from "./copy"
import { DonationForm } from "./donation-form"

export const DonationDialog = ({
  donationDialogOpen, setDonationDialogOpen, resetDonationForm, t, donationError, donationAmount,
  setDonationAmount, isLoggedIn, donationEmail, userProfile, setDonationEmail, donationName,
  setDonationName, donationLoading, submitDonation,
}: {
  donationDialogOpen: boolean
  setDonationDialogOpen: Dispatch<SetStateAction<boolean>>
  resetDonationForm: () => void
  t: FooterText
  donationError: string | null
  donationAmount: string
  setDonationAmount: Dispatch<SetStateAction<string>>
  isLoggedIn: boolean
  donationEmail: string
  userProfile: { id?: string; name?: string; email?: string }
  setDonationEmail: Dispatch<SetStateAction<string>>
  donationName: string
  setDonationName: Dispatch<SetStateAction<string>>
  donationLoading: boolean
  submitDonation: () => Promise<void>
}) => (
  <Dialog open={donationDialogOpen} onOpenChange={(state) => { setDonationDialogOpen(state); if (!state) resetDonationForm() } }>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{t.dialogTitle}</DialogTitle>
        <DialogDescription>{t.dialogText}</DialogDescription>
      </DialogHeader>
      <DonationForm t={t} donationError={donationError} donationAmount={donationAmount} setDonationAmount={setDonationAmount} isLoggedIn={isLoggedIn} donationEmail={donationEmail} userProfile={userProfile} setDonationEmail={setDonationEmail} donationName={donationName} setDonationName={setDonationName} />
      <DialogFooter className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => setDonationDialogOpen(false)} disabled={donationLoading}>
          {t.cancel}
        </Button>
        <Button onClick={submitDonation} disabled={donationLoading}>
          {donationLoading ? t.creating : t.continue}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
)
