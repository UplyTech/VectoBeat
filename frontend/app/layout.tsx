import type React from "react"
import type { Metadata } from "next"
import { Suspense } from "react"
import { Anybody, Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { CookieBanner } from "@/components/cookie-banner"
import { ProfileQuestion } from "@/components/community/profile-question"
import { ConsentGatedInsights } from "@/components/consent-gated-insights"
import { ScrollMotion } from "@/components/site/scroll-motion"
import { Backdrop } from "@/components/site/backdrop"
import { Sleeve } from "@/components/site/sleeve"
import { SkipLink } from "@/components/site/skip-link"
import { UiLanguageProvider } from "@/lib/ui-language"
import { LANGUAGE_CODES, LANGUAGES } from "@/lib/i18n/languages"
import { sharePictureUrl } from "@/lib/share-picture"
import { MoneyProvider } from "@/lib/money"
import { LESS_MOTION_SCRIPT } from "@/lib/motion"
import { getMoney } from "@/lib/money-server"
import { getCountry, getText, getUiLanguage, languageForBrowser } from "@/lib/ui-language-server"
import { SiteAnalyticsTracker } from "@/components/site-analytics"

const _geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const _anybody = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anybody" })
const _geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

export async function generateMetadata(): Promise<Metadata> {
  const text = await getText()
  const title = text({ en: "VectoBeat | Music bot for your Discord server", de: "VectoBeat | Musikbot für deinen Discord-Server" })
  const description = text({
    en: "Music for your Discord voice channel. Invite the bot, type /play, and everyone hears the same song.",
    de: "Musik für deinen Discord-Sprachkanal. Bot einladen, /play tippen, und alle hören dasselbe Lied.",
  })
  return {
    metadataBase: new URL("https://vectobeat.uplytech.de"),
    title: { default: title, template: "%s | VectoBeat" },
    description,
    applicationName: "VectoBeat",
    openGraph: { title, description, type: "website", url: "/", siteName: "VectoBeat", images: [{ url: sharePictureUrl("/", title), width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [sharePictureUrl("/", title)] },
    alternates: { canonical: "/" },
    icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/logo.png", sizes: "512x512" }], shortcut: ["/favicon.ico"], apple: "/apple-icon.png" },
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const language = await getUiLanguage()
  const { accepted, script } = await languageForBrowser(language)
  return (
    <html dir={LANGUAGES[language].dir}
      lang={language}
      suppressHydrationWarning
      data-language={language}
      className={`${_geist.variable} ${_geistMono.variable} ${_anybody.variable}`}
    >
      <head>
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        {/* The Content-Security-Policy is sent as a header for every path from next.config.mjs. */}
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        <script dangerouslySetInnerHTML={{ __html: LESS_MOTION_SCRIPT }} />
        {/* The page needs these texts before it starts, so nothing may overtake them. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        {script && <script src={script} />}
      </head>
      <body className={`font-sans antialiased`}>
        <UiLanguageProvider language={language} country={await getCountry()} accepted={accepted} online={[...LANGUAGE_CODES]}>
        <MoneyProvider money={await getMoney()}>
          <Backdrop />
          <ScrollMotion />
          <SkipLink />
          {/* Ahead of the page, so that the keyboard meets the question first. */}
          <CookieBanner />
          <ProfileQuestion />
          <div id="page" className="relative z-[1]">{children}</div>
          <Sleeve />
        </MoneyProvider>
        </UiLanguageProvider>
        {/* Vercel Analytics and Speed Insights only work on Vercel; self-hosted they load blocked or missing scripts. */}
        {/* Loaded only after analytics consent from the cookie banner. */}
        {process.env.VERCEL ? <ConsentGatedInsights /> : null}
        <Suspense fallback={null}>
          <SiteAnalyticsTracker />
        </Suspense>
      </body>
    </html>
  )
}
