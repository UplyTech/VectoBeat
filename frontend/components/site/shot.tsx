"use client"

import Image from "next/image"
import { useUiLanguage } from "@/lib/ui-language"

/**
 * A picture of the Control Panel in the language of the page.
 * English is public/shots/<name>.webp, every other language public/shots/<name>-<code>.webp.
 */
const TRANSLATED = new Set(["de"])

export function Shot({ name, alt, phone, className, priority }: { name: string; alt: string; phone?: boolean; className?: string; priority?: boolean }) {
  const language = useUiLanguage()
  const file = TRANSLATED.has(language) ? `${name}-${language}` : name
  return <Image src={`/shots/${file}.webp`} alt={alt} width={phone ? 390 : 1440} height={phone ? 844 : 900} className={className} priority={priority} />
}
