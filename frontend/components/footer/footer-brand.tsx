"use client"

/** Name, description and channels. */
import Link from "next/link"
import Image from "next/image"
import { BotStatus } from "@/components/site/bot-status"
import { SmartLink } from "@/components/site/smart-link"
import { COMPANY_WEBSITE } from "@/lib/legal/company"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { SOCIALS } from "./copy"

export const FooterBrand = () => {
  const text = useText()

  return (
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
  )
}
