"use client"

/** Amount, mail and name of a donation. */
import type { Dispatch, SetStateAction } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { FooterText } from "./copy"

export const DonationForm = ({
  t, donationError, donationAmount, setDonationAmount, isLoggedIn, donationEmail, userProfile,
  setDonationEmail, donationName, setDonationName,
}: {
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
}) => (
  <div className="space-y-4 py-2">
    <div className="space-y-2">
      <Label htmlFor="donation-amount">{t.amount}</Label>
      <Input
        id="donation-amount"
        aria-describedby={donationError ? "donation-error" : undefined}
        type="number"
        min="0.5"
        step="0.01"
        value={donationAmount}
        onChange={(e) => setDonationAmount(e.target.value)}
        placeholder="5" />
    </div>
    <div className="space-y-2">
      <Label htmlFor="donation-email">
        {t.receiptEmail} {isLoggedIn ? <span className="text-foreground/60">{t.prefilled}</span> : null}
      </Label>
      <Input
        id="donation-email"
        autoComplete="email"
        aria-describedby={donationError ? "donation-error" : undefined}
        type="email"
        value={donationEmail || userProfile.email || ""}
        onChange={(e) => setDonationEmail(e.target.value)}
        placeholder="you@example.com" />
    </div>
    <div className="space-y-2">
      <Label htmlFor="donation-name">{t.name}</Label>
      <Input
        id="donation-name"
        autoComplete="name"
        value={donationName || userProfile.name || ""}
        onChange={(e) => setDonationName(e.target.value)}
        placeholder={t.namePlaceholder} />
    </div>
    {donationError && <p id="donation-error" role="alert" className="text-sm text-destructive">{donationError}</p>}
  </div>
)
