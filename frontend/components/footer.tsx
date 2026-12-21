"use client"

import Link from "next/link"
import Image from "next/image"
import { Mail, MessageSquare, ShieldCheck, Clock, LifeBuoy } from "lucide-react"
import {
  SiGithub,
  SiGitlab,
  SiInstagram,
  SiLinkedin,
  SiTwitch,
  SiX,
  SiYoutube,
} from "react-icons/si"
import { useEffect, useState } from "react"
import { DISCORD_BOT_INVITE_URL } from "@/lib/config"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiClient } from "@/lib/api-client"
import { openConsentSettings } from "@/lib/consent"
import { COMPANY_WEBSITE, COMPANY_WEBSITE_LABEL, PRIVACY_EMAIL, SUPPORT_EMAIL } from "@/lib/legal/company"
import { legalHref, useUiLanguage, type UiLanguage } from "@/lib/ui-language"

type FooterLink = { label: string; href: string; external?: boolean; legal?: boolean }

const COPY = {
  de: {
    tagline: "Musik für deinen Discord-Server",
    about:
      "VectoBeat spielt Musik in Discord-Sprachkanälen. Im Panel verwaltest du Server-Einstellungen, Playlists und deinen Plan. Die Zahlen auf der Statistikseite kommen direkt vom Bot.",
    projectOf: "VectoBeat ist ein Projekt von UplyTech:",
    statsTitle: "Live-Statistik",
    statsText: "Latenz, Laufzeit und aktive Streams siehst du unter",
    securityTitle: "Sicherheit",
    securityText: "Zwei-Faktor-Anmeldung, Sitzungen und Zugriffe verwaltest du in deinem",
    account: "Konto",
    support: "Support",
    privacy: "Datenschutz und Recht",
    contactForm: "Kontaktformular",
    contactFormValue: "Schreib uns im Panel",
    supportTitle: "Antwortzeit",
    supportText: "Wir antworten in der Regel binnen 2 Werktagen. Anfragen zu bezahlten Plänen beantworten wir zuerst.",
    groups: { product: "Produkt", company: "Über uns", resources: "Hilfe", legal: "Rechtliches", community: "Community" },
    links: {
      home: "Startseite", pricing: "Preise", features: "Funktionen", blog: "Blog", security: "Sicherheit",
      about: "Über VectoBeat", contact: "Kontakt", technology: "Technik, die wir nutzen", roadmap: "Roadmap",
      stats: "Statistik", supportDesk: "Support-Desk", developer: "Entwickler",
      imprint: "Impressum", privacyPolicy: "Datenschutzerklärung", terms: "AGB", withdrawal: "Widerrufsbelehrung", cancelContracts: "Verträge hier kündigen",
      forum: "Forum", changelog: "Changelog", docs: "Dokumentation", invite: "Zu Discord hinzufügen",
      controlPanel: "Control Panel", accountLink: "Konto",
    },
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
    tagline: "Music for your Discord server",
    about:
      "VectoBeat plays music in Discord voice channels. In the panel you manage server settings, playlists and your plan. The numbers on the statistics page come straight from the bot.",
    projectOf: "VectoBeat is a project of UplyTech:",
    statsTitle: "Live statistics",
    statsText: "See latency, uptime and active streams at",
    securityTitle: "Security",
    securityText: "Manage two-factor sign-in, sessions and access in your",
    account: "account",
    support: "Support",
    privacy: "Privacy and legal",
    contactForm: "Contact form",
    contactFormValue: "Write to us in the panel",
    supportTitle: "Response time",
    supportText: "We usually reply within 2 working days. Requests about paid plans are answered first.",
    groups: { product: "Product", company: "Company", resources: "Help", legal: "Legal", community: "Community" },
    links: {
      home: "Home", pricing: "Pricing", features: "Features", blog: "Blog", security: "Security",
      about: "About", contact: "Contact", technology: "Technology we use", roadmap: "Roadmap",
      stats: "Statistics", supportDesk: "Support desk", developer: "Developer",
      imprint: "Legal notice", privacyPolicy: "Privacy policy", terms: "Terms", withdrawal: "Withdrawal notice", cancelContracts: "Cancel contracts here",
      forum: "Forum", changelog: "Changelog", docs: "Documentation", invite: "Add to Discord",
      controlPanel: "Control panel", accountLink: "Account",
    },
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
} as const

const buildLinkGroups = (language: UiLanguage) => {
  const t = COPY[language].links
  const groups: { key: keyof (typeof COPY)["de"]["groups"]; links: FooterLink[] }[] = [
    {
      key: "product",
      links: [
        { label: t.home, href: "/" },
        { label: t.pricing, href: "/pricing" },
        { label: t.features, href: "/features" },
        { label: t.blog, href: "/blog" },
        { label: t.security, href: "/security-patches" },
      ],
    },
    {
      key: "company",
      links: [
        { label: t.about, href: "/about" },
        { label: t.contact, href: "/contact" },
        { label: t.technology, href: "/technik", legal: true },
        { label: t.roadmap, href: "/roadmap" },
      ],
    },
    {
      key: "resources",
      links: [
        { label: t.stats, href: "/stats" },
        { label: t.supportDesk, href: "/support-desk" },
        { label: t.developer, href: "/developer" },
      ],
    },
    {
      key: "legal",
      links: [
        { label: t.imprint, href: "/imprint", legal: true },
        { label: t.privacyPolicy, href: "/privacy", legal: true },
        { label: t.terms, href: "/terms", legal: true },
        { label: t.withdrawal, href: "/widerrufsbelehrung", legal: true },
        // § 312k BGB: permanently reachable, usable without sign-in.
        { label: t.cancelContracts, href: "/vertraege-kuendigen", legal: true },
      ],
    },
    {
      key: "community",
      links: [
        { label: t.forum, href: "/forum" },
        { label: "GitHub", href: "https://github.com/VectoDE/VectoBeat", external: true },
        { label: t.changelog, href: "/changelog" },
        { label: t.docs, href: "https://github.com/VectoDE/VectoBeat#readme", external: true },
        { label: t.invite, href: DISCORD_BOT_INVITE_URL, external: true },
      ],
    },
  ]
  return groups
}

export default function Footer() {
  const currentYear = new Date().getFullYear()
  const language = useUiLanguage()
  const t = COPY[language]
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [userProfile, setUserProfile] = useState<{ id?: string; name?: string; email?: string }>({})
  const [donationDialogOpen, setDonationDialogOpen] = useState(false)
  const [donationLoading, setDonationLoading] = useState(false)
  const [donationError, setDonationError] = useState<string | null>(null)
  const [donationAmount, setDonationAmount] = useState("5")
  const [donationEmail, setDonationEmail] = useState("")
  const [donationName, setDonationName] = useState("")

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

  const contactItems = [
    { label: t.support, value: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}`, Icon: LifeBuoy },
    { label: t.privacy, value: PRIVACY_EMAIL, href: `mailto:${PRIVACY_EMAIL}`, Icon: Mail },
    { label: t.contactForm, value: t.contactFormValue, href: "/contact", Icon: MessageSquare },
  ]

  return (
    <footer className="bg-card/60 border-t border-border/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-14">
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-6">
            <div className="rounded-2xl border border-border/50 bg-background/80 p-6 shadow-[0_10px_40px_rgba(0,0,0,0.2)]">
              <div className="flex items-center gap-3 mb-4">
                <Image src="/logo.png" alt="VectoBeat" width={32} height={32} className="h-8 w-8 rounded-md" />
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-foreground/60">VectoBeat</p>
                  <p className="text-lg font-semibold text-foreground">{t.tagline}</p>
                </div>
              </div>
              <p className="text-foreground/70 text-sm leading-relaxed">{t.about}</p>
              <p className="mt-3 text-foreground/70 text-sm">
                {t.projectOf}{" "}
                <a href={COMPANY_WEBSITE} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline underline-offset-2">
                  {COMPANY_WEBSITE_LABEL}
                </a>
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary mb-2">
                  <Clock size={16} />
                  {t.statsTitle}
                </div>
                <p className="text-xs text-foreground/70 leading-relaxed">
                  {t.statsText}{" "}
                  <Link href="/stats" className="text-primary hover:underline underline-offset-2">
                    vectobeat.uplytech.de/stats
                  </Link>
                </p>
              </div>
              <div className="rounded-2xl border border-secondary/40 bg-secondary/5 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-secondary mb-2">
                  <ShieldCheck size={16} />
                  {t.securityTitle}
                </div>
                <p className="text-xs text-foreground/70 leading-relaxed">
                  {t.securityText}{" "}
                  <Link href="/account" className="text-secondary hover:underline underline-offset-2">
                    {t.account}
                  </Link>
                  .
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 text-sm">
              {contactItems.map(({ label, value, href, Icon }) => (
                <div key={label} className="rounded-xl border border-border/40 bg-card/50 p-4">
                  <div className="flex items-center gap-2 text-foreground font-semibold mb-1">
                    <Icon size={14} className="text-primary" />
                    {label}
                  </div>
                  {href.startsWith("/") ? (
                    <Link href={href} className="text-foreground/60 text-xs hover:text-primary">
                      {value}
                    </Link>
                  ) : (
                    <a href={href} className="text-foreground/60 text-xs hover:text-primary break-all">
                      {value}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border/60 bg-background/70 p-6 space-y-3">
            <p className="text-xs uppercase tracking-[0.35em] text-foreground/50">{t.supportTitle}</p>
            <p className="text-sm text-foreground/80 leading-relaxed">{t.supportText}</p>
          </div>
        </div>

        <div className="grid gap-8 md:grid-cols-3 lg:grid-cols-5">
          {buildLinkGroups(language).map((group) => (
            <div key={group.key}>
              <p className="text-xs uppercase tracking-[0.4em] text-foreground/50 mb-3">{t.groups[group.key]}</p>
              <ul className="space-y-2 text-sm text-foreground/70">
                {group.links.map((link) =>
                  link.external ? (
                    <li key={link.href}>
                      <a href={link.href} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                        {link.label}
                      </a>
                    </li>
                  ) : (
                    <li key={link.href}>
                      <Link href={link.legal ? legalHref(link.href, language) : link.href} className="hover:text-primary transition-colors">
                        {link.label}
                      </Link>
                    </li>
                  ),
                )}
                {group.key === "legal" && (
                  <li>
                    <button
                      type="button"
                      onClick={openConsentSettings}
                      className="text-left hover:text-primary transition-colors"
                    >
                      {t.consentSettings}
                    </button>
                  </li>
                )}
                {group.key === "resources" && isLoggedIn && (
                  <li>
                    <Link href="/control-panel" className="hover:text-primary transition-colors">
                      {t.links.controlPanel}
                    </Link>
                  </li>
                )}
                {group.key === "resources" && isLoggedIn && (
                  <li>
                    <Link href="/account" className="hover:text-primary transition-colors">
                      {t.links.accountLink}
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-border/30 pt-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <p className="text-foreground/70 text-sm">© 2021–{currentYear} UplyTech</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={openDonationDialog} disabled={donationLoading} aria-describedby="support-no-receipt">
                  {donationLoading ? t.supportOpening : t.supportButton}
                </Button>
                <span id="support-no-receipt" className="text-xs text-foreground/60">
                  {t.noReceipt}
                </span>
                {donationError && !donationDialogOpen && <span className="text-xs text-destructive">{donationError}</span>}
              </div>
            </div>

            {/* Social Links */}
            <div className="flex gap-4">
              {[
                { icon: SiYoutube, href: "https://youtube.com/@vectode", label: "YouTube" },
                { icon: SiTwitch, href: "https://twitch.tv/VectoDE", label: "Twitch" },
                { icon: SiInstagram, href: "https://www.instagram.com/vecto_de", label: "Instagram" },
                { icon: SiX, href: "https://x.com/vecto_de", label: "X (Twitter)" },
                { icon: SiGithub, href: "https://github.com/VectoDE", label: "GitHub" },
                { icon: SiGitlab, href: "https://gitlab.com/timhauke99", label: "GitLab" },
                { icon: SiLinkedin, href: "https://www.linkedin.com/in/tim-hauke-b3b24b2b5/", label: "LinkedIn" },
                { icon: Mail, href: `mailto:${SUPPORT_EMAIL}`, label: `E-Mail: ${SUPPORT_EMAIL}` },
              ].map((social) => {
                const Icon = social.icon
                return (
                  <a
                    key={social.href}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-foreground/70 hover:text-primary transition-colors"
                    aria-label={social.label}
                  >
                    <Icon size={20} />
                  </a>
                )
              })}
            </div>
          </div>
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
                value={donationName || userProfile.name || ""}
                onChange={(e) => setDonationName(e.target.value)}
                placeholder={t.namePlaceholder}
              />
            </div>
            {donationError && <p className="text-sm text-destructive">{donationError}</p>}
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
