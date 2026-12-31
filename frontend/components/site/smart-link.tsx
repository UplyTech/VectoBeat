"use client"

import Link from "next/link"
import type { ComponentProps } from "react"
import { legalHref, useText, useUiLanguage } from "@/lib/ui-language"
import type { SiteLink } from "@/lib/site-links"

/** A link from `lib/site-links`: external ones open in a new tab, legal ones keep the language. */
export function SmartLink({ link, children, ...props }: { link: SiteLink } & Omit<ComponentProps<"a">, "href">) {
  const language = useUiLanguage()
  const text = useText()
  const content = children ?? text(link.label)
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" {...props}>
        {content}
      </a>
    )
  }
  return (
    <Link href={link.legal ? legalHref(link.href, language) : link.href} {...props}>
      {content}
    </Link>
  )
}
