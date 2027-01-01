"use client"

import { Heart } from "lucide-react"
import { useState } from "react"
import { CountrySelect } from "@/components/site/country-select"
import { LanguageSwitch } from "@/components/site/language-switch"
import { SmartLink } from "@/components/site/smart-link"
import { apiClient } from "@/lib/api-client"
import { COMPANY_WEBSITE } from "@/lib/legal/company"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { COPY } from "./footer/copy"
import { useLogin } from "./footer/use-login"
import { FooterBrand } from "./footer/footer-brand"
import { FooterGroups } from "./footer/footer-groups"
import { DonationDialog } from "./footer/donation-dialog"

export default function Footer() {
  const currentYear = new Date().getFullYear()
  const text = useText()
  const t = text(COPY)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [userProfile, setUserProfile] = useState<{ id?: string; name?: string; email?: string }>({})
  const [donationDialogOpen, setDonationDialogOpen] = useState(false)
  const [donationLoading, setDonationLoading] = useState(false)
  const [donationError, setDonationError] = useState<string | null>(null)
  const [donationAmount, setDonationAmount] = useState("5")
  const [donationEmail, setDonationEmail] = useState("")
  const [donationName, setDonationName] = useState("")
  /** On phones the links are folded away by topic, otherwise the end of every page would be four screens long. */
  const [openGroup, setOpenGroup] = useState<string | null>(null)

  useLogin({ setIsLoggedIn, setUserProfile })

  const resetDonationForm = () => {
    setDonationAmount("5")
    setDonationEmail(userProfile.email || "")
    setDonationName(userProfile.name || "")
    setDonationError(null)
    setDonationLoading(false)
  }

  const openDonationDialog = () => {
    resetDonationForm()
    setDonationDialogOpen(true)
  }

  const submitDonation = async () => {
    const amountNumber = Number(String(donationAmount).replace(",", "."))
    if (!Number.isFinite(amountNumber)) {
      setDonationError(t.errors.amount)
      return
    }
    if (amountNumber < 0.5) {
      setDonationError(t.errors.minimum)
      return
    }
    if (!isLoggedIn) {
      const email = donationEmail.trim()
      if (!email || !email.includes("@")) {
        setDonationError(t.errors.email)
        return
      }
    }

    setDonationError(null)
    setDonationLoading(true)
    try {
      const payload: Record<string, any> = {
        amount: amountNumber,
        source: "footer",
      }
      const email = (donationEmail || userProfile.email || "").trim()
      const name = (donationName || userProfile.name || "").trim()
      if (email) payload.email = email
      if (name) payload.name = name
      if (userProfile.id) payload.discordId = userProfile.id

      const response = await apiClient<any>("/api/donate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!response?.url) {
        throw new Error(response?.error || t.errors.noLink)
      }
      window.location.href = response.url
      setDonationDialogOpen(false)
    } catch (error) {
      const message = error instanceof Error ? error.message : t.errors.noLink
      setDonationError(message)
    } finally {
      setDonationLoading(false)
    }
  }

  return (
    <footer className="relative mt-24 bg-[#220f45]">
      <div className="wrap grid gap-10 py-12 sm:gap-12 sm:py-16 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-16">
        <FooterBrand />

        <FooterGroups openGroup={openGroup} setOpenGroup={setOpenGroup} t={t} />
      </div>

      <div className="border-t border-white/10">
        <div className="wrap flex flex-col gap-5 py-6 text-sm text-foreground/60 md:flex-row md:items-center md:justify-between">
          <p>
            © 2021–{currentYear} VectoBeat.{" "}
            {text({ en: "Distributed by", de: "Vertrieben von" })}{" "}
            <a href={COMPANY_WEBSITE} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-primary">
              UplyTech
            </a>
            .{" "}
            {text({ en: "Not affiliated with Discord Inc.", de: "Keine Verbindung zu Discord Inc." })}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <span id="support-no-receipt">{t.noReceipt}</span>
            <button type="button" onClick={openDonationDialog} disabled={donationLoading} aria-describedby="support-no-receipt" className="btn btn-sm btn-line">
              <Heart size={16} /> <span>{donationLoading ? t.supportOpening : t.supportButton}</span>
            </button>
            <SmartLink link={LINKS.cancelContracts} className="btn btn-sm btn-line" />
            <CountrySelect />
            <LanguageSwitch />
          </div>
          {donationError && !donationDialogOpen && <span role="alert" className="text-destructive">{donationError}</span>}
        </div>
      </div>

      <DonationDialog donationDialogOpen={donationDialogOpen} setDonationDialogOpen={setDonationDialogOpen} resetDonationForm={resetDonationForm} t={t} donationError={donationError} donationAmount={donationAmount} setDonationAmount={setDonationAmount} isLoggedIn={isLoggedIn} donationEmail={donationEmail} userProfile={userProfile} setDonationEmail={setDonationEmail} donationName={donationName} setDonationName={setDonationName} donationLoading={donationLoading} submitDonation={submitDonation} />
    </footer>
  )
}
