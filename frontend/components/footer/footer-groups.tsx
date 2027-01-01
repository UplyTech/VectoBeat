"use client"

/** The lists of links. */
import { ChevronDown } from "lucide-react"
import type { Dispatch, SetStateAction } from "react"
import { SmartLink } from "@/components/site/smart-link"
import { openConsentSettings } from "@/lib/consent"
import { PRIVACY_EMAIL } from "@/lib/legal/company"
import { FOOTER_GROUPS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import type { FooterText } from "./copy"

export const FooterGroups = ({ openGroup, setOpenGroup, t }: {
  openGroup: string | null
  setOpenGroup: Dispatch<SetStateAction<string | null>>
  t: FooterText
}) => {
  const text = useText()

  return (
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
  )
}
