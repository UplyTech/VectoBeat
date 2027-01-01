"use client"

/** Head of an area and ways back. */
import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { ViewHeader } from "@/components/panel/ui"
import type { TeamArea } from "@/lib/team/roles"
import { useText } from "@/lib/ui-language"
import { AREA_INFO } from "../areas"

export function AreaHeader({ area, actions }: { area: TeamArea; actions?: ReactNode }) {
  const text = useText()
  return <ViewHeader title={text(AREA_INFO[area].label)} intro={text(AREA_INFO[area].intro)} actions={actions} />
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-5 inline-flex min-h-9 items-center gap-2 text-foreground/70 hover:text-primary">
      <ArrowLeft aria-hidden size={17} /> {children}
    </Link>
  )
}

/** The same for pages that open in their own place, without an address. */
export function BackLinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="mb-5 flex min-h-9 items-center gap-2 text-foreground/70 hover:text-primary">
      <ArrowLeft aria-hidden size={17} /> {children}
    </button>
  )
}
