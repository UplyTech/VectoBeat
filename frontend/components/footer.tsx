"use client"

import Link from "next/link"
import Image from "next/image"
import { ChevronDown, Heart, Mail } from "lucide-react"
import { FaLinkedin } from "react-icons/fa"
import {
  SiGithub,
  SiGitlab,
  SiInstagram,
  SiTwitch,
  SiX,
  SiYoutube,
} from "react-icons/si"
import { useEffect, useState } from "react"
import { BotStatus } from "@/components/site/bot-status"
import { CountrySelect } from "@/components/site/country-select"
import { LanguageSwitch } from "@/components/site/language-switch"
import { SmartLink } from "@/components/site/smart-link"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiClient } from "@/lib/api-client"
import { openConsentSettings } from "@/lib/consent"
import { COMPANY_WEBSITE, PRIVACY_EMAIL, SUPPORT_EMAIL } from "@/lib/legal/company"
import { FOOTER_GROUPS, LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const COPY = {
  de: {
    consentSettings: "Datenschutz-Einstellungen",
    supportButton: "Unterstützen",
    supportOpening: "Stripe wird geöffnet …",
    noReceipt: "Freiwillig, keine Spendenquittung",
    dialogTitle: "VectoBeat unterstützen",
    dialogText:
      "Du zahlst einen frei gewählten Betrag über Stripe. Die Zahlung ist freiwillig, du bekommst dafür keinen Plan und keine Leistung. Eine Spendenquittung stellen wir nicht aus.",
    amount: "Betrag in EUR",
    receiptEmail: "E-Mail für den Zahlungsbeleg",
    prefilled: "(aus deinem Konto)",
    name: "Name (optional)",
    namePlaceholder: "Dein Name",
    cancel: "Abbrechen",
    continue: "Weiter zu Stripe",
    creating: "Bezahlseite wird erstellt …",
    errors: {
      amount: "Bitte gib einen gültigen Betrag ein.",
      minimum: "Der Mindestbetrag ist 0,50 €.",
      email: "Bitte gib eine gültige E-Mail-Adresse für den Zahlungsbeleg ein.",
      noLink: "Die Bezahlseite konnte nicht erstellt werden.",
    },
  },
  en: {
    consentSettings: "Privacy settings",
    supportButton: "Support us",
    supportOpening: "Opening Stripe …",
    noReceipt: "Voluntary, no donation receipt",
    dialogTitle: "Support VectoBeat",
    dialogText:
      "You pay an amount of your choice via Stripe. The payment is voluntary; you get no plan and no service for it. We do not issue donation receipts.",
    amount: "Amount in EUR",
    receiptEmail: "Email for the payment receipt",
    prefilled: "(from your account)",
    name: "Name (optional)",
    namePlaceholder: "Your name",
    cancel: "Cancel",
    continue: "Continue to Stripe",
    creating: "Creating payment page …",
    errors: {
      amount: "Please enter a valid amount.",
      minimum: "The minimum amount is €0.50.",
      email: "Please enter a valid email address for the payment receipt.",
      noLink: "The payment page could not be created.",
    },
  },
}

const SOCIALS = [
  { Icon: SiYoutube, href: "https://youtube.com/@vectode", label: "YouTube" },
  { Icon: SiTwitch, href: "https://twitch.tv/VectoDE", label: "Twitch" },
  { Icon: SiInstagram, href: "https://www.instagram.com/vecto_de", label: "Instagram" },
  { Icon: SiX, href: "https://x.com/vecto_de", label: "X" },
  { Icon: SiGithub, href: "https://github.com/UplyTech/VectoBeat", label: "GitHub" },
  { Icon: SiGitlab, href: "https://gitlab.com/timhauke99", label: "GitLab" },
  { Icon: FaLinkedin, href: "https://www.linkedin.com/in/tim-hauke-b3b24b2b5/", label: "LinkedIn" },
  { Icon: Mail, href: `mailto:${SUPPORT_EMAIL}`, label: SUPPORT_EMAIL },
]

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

  useEffect(() => {
    const checkLoginStatus = async () => {
      try {
        const data = await apiClient<any>("/api/verify-session", {
          credentials: "include",
        })
        setIsLoggedIn(Boolean(data?.authenticated))
        if (data?.authenticated) {
          setUserProfile({
            id: data.id || data.discordId || "",
            name: data.displayName || data.username || "",
            email: data.email || "",
          })
        } else {
          setUserProfile({})
        }
      } catch {
        setIsLoggedIn(false)
        setUserProfile({})
      }
    }
    checkLoginStatus()
  }, [])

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
        <div className="space-y-6">
          <Link href="/" className="inline-flex items-center gap-3" aria-label="VectoBeat">
            <Image src="/logo.png" alt="" width={64} height={64} className="size-16" />
            <span className="font-display text-3xl font-extrabold tracking-tight">VectoBeat</span>
          </Link>
          <p className="max-w-[34ch] text-foreground/70">
            {text({ en: "Music for your Discord server. A project of ", de: "Musik für deinen Discord-Server. Ein Projekt von " })}
            <a href={COMPANY_WEBSITE} target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground underline decoration-primary underline-offset-4">
              UplyTech
            </a>
            .
          </p>
          <BotStatus />
          <div className="flex flex-wrap gap-3">
            <SmartLink link={LINKS.invite} className="btn btn-line" />
          </div>
          <ul className="-ml-2.5 flex flex-wrap lg:-mr-3 lg:flex-nowrap">
            {SOCIALS.map(({ Icon, href, label }) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="flex size-10 items-center justify-center rounded-lg text-foreground/70 transition-colors hover:text-primary lg:w-9">
                  <Icon size={20} aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-x-6 max-sm:border-t max-sm:border-white/10 sm:grid-cols-3 sm:gap-y-10">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.label.en} className="max-sm:border-b max-sm:border-white/10">
              <h2 className="font-sans text-base font-semibold tracking-normal sm:mb-3">
                <span className="max-sm:hidden">{text(group.label)}</span>
                <button type="button" aria-expanded={openGroup === group.label.en} onClick={() => setOpenGroup(openGroup === group.label.en ? null : group.label.en)} className="flex min-h-13 w-full items-center justify-between text-left text-lg sm:hidden">
                  {text(group.label)} <ChevronDown aria-hidden size={20} className={cn("text-foreground/60 transition-transform", openGroup === group.label.en && "rotate-180")} />
                </button>
              </h2>
              <ul className={cn("max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-5 max-sm:pb-4", openGroup !== group.label.en && "max-sm:hidden")}>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <SmartLink link={link} className="inline-flex min-h-11 items-center sm:min-h-9 text-base text-foreground/65 transition-colors hover:text-primary" />
                  </li>
                ))}
                {group.label.en === "Legal" && (
                  <li>
                    <a href={`mailto:${PRIVACY_EMAIL}`} className="inline-flex min-h-11 items-center sm:min-h-9 break-all text-base text-foreground/65 transition-colors hover:text-primary">
                      {PRIVACY_EMAIL}
                    </a>
                  </li>
                )}
                {group.label.en === "Legal" && (
                  <li>
                    <button type="button" onClick={openConsentSettings} className="inline-flex min-h-11 items-center sm:min-h-9 text-left text-base text-foreground/65 transition-colors hover:text-primary">
                      {t.consentSettings}
                    </button>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>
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

      <Dialog open={donationDialogOpen} onOpenChange={(state) => { setDonationDialogOpen(state); if (!state) resetDonationForm() }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.dialogTitle}</DialogTitle>
            <DialogDescription>{t.dialogText}</DialogDescription>
          </DialogHeader>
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
                placeholder="5"
              />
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
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="donation-name">{t.name}</Label>
              <Input
                id="donation-name"
                autoComplete="name"
                value={donationName || userProfile.name || ""}
                onChange={(e) => setDonationName(e.target.value)}
                placeholder={t.namePlaceholder}
              />
            </div>
            {donationError && <p id="donation-error" role="alert" className="text-sm text-destructive">{donationError}</p>}
          </div>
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
    </footer>
  )
}
