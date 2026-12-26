import type React from "react"
import type { Metadata } from "next"
import { Suspense } from "react"
import { Anybody, Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { CookieBanner } from "@/components/cookie-banner"
import { ConsentGatedInsights } from "@/components/consent-gated-insights"
import { Backdrop } from "@/components/site/backdrop"
import { SkipLink } from "@/components/site/skip-link"
import { UiLanguageProvider } from "@/lib/ui-language"
import { LANGUAGES } from "@/lib/i18n/languages"
import { getUiLanguage } from "@/lib/ui-language-server"
import { SiteAnalyticsTracker } from "@/components/site-analytics"

const _geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const _anybody = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anybody" })
const _geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

export const metadata: Metadata = {
  metadataBase: new URL("https://vectobeat.uplytech.de"),
  title: {
    default: "VectoBeat - Premium Discord Music Bot | Professional Audio Streaming",
    template: "%s | VectoBeat",
  },
  description:
    "The ultimate Discord music bot with high-fidelity audio streaming, advanced playback controls, multi-source support, and premium features for communities of any size.",
  applicationName: "VectoBeat",
  generator: "VectoBeat",
  keywords: [
    "Discord music bot",
    "VectoBeat",
    "Lavalink v4",
    "audio streaming",
    "premium music bot",
    "discord automation",
    "discord analytics",
    "discord dj",
  ],
  openGraph: {
    title: "VectoBeat - Premium Discord Music Bot",
    description: "Professional-grade music streaming for Discord servers",
    type: "website",
    url: "/",
    siteName: "VectoBeat",
    images: [
      {
        url: "/favicon.ico",
        width: 1200,
        height: 630,
        alt: "VectoBeat - Premium Discord Music Bot",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "VectoBeat - Premium Discord Music Bot",
    description: "Professional-grade music streaming for Discord servers",
    images: ["/favicon.ico"],
    creator: "@vectobeat",
  },
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/logo.png", sizes: "512x512" },
    ],
    shortcut: ["/favicon.ico"],
    apple: "/apple-icon.png",
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const language = await getUiLanguage()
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
      </head>
      <body className={`font-sans antialiased`}>
        <UiLanguageProvider language={language}>
          <Backdrop />
          <SkipLink />
          {/* Ahead of the page, so that the keyboard meets the question first. */}
          <CookieBanner />
          <div id="page" className="relative z-[1]">{children}</div>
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
