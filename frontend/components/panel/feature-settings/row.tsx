"use client"

/** One setting with its name. */
import type { ReactNode } from "react"
import Link from "next/link"
import { Lock } from "lucide-react"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { TIER_SEQUENCE, type ServerFeatureSettings } from "@/lib/server-settings"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export const covers = (tier: MembershipTier, needed?: MembershipTier) => !needed || TIER_SEQUENCE.indexOf(tier) >= TIER_SEQUENCE.indexOf(needed)

/** One setting: name and explanation on the left, the control on the right. */
export function SettingRow({ id, label, description, lockedBy, wide, children }: { id: string; label: ReactNode; description?: ReactNode; lockedBy?: MembershipTier; wide?: boolean; children: ReactNode }) {
  const text = useText()
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-border/70 py-4 first:pt-0 last:border-0 last:pb-0", wide && "sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,320px)]")}>
      <div className="min-w-0 flex-1 basis-56">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {description && (
          <p id={`${id}-hint`} className="mt-0.5 max-w-[62ch] text-base text-foreground/60">
            {description}
          </p>
        )}
        {lockedBy && (
          <Link href={lockedBy === "enterprise" ? "/enterprise" : `/pricing#${lockedBy}`} className="mt-1 inline-flex min-h-6 items-center gap-1.5 text-base font-medium text-primary hover:underline">
            <Lock size={14} /> {text({ en: `With ${MEMBERSHIP_TIERS[lockedBy].name}`, de: `Mit ${MEMBERSHIP_TIERS[lockedBy].name}` })}
          </Link>
        )}
      </div>
      <div className={cn("max-w-full shrink-0", wide && "w-full")}>{children}</div>
    </div>
  )
}

export type Common = {
  settings: ServerFeatureSettings
  tier: MembershipTier
  onChange: (_updates: Partial<ServerFeatureSettings>) => void
}
