import { cn } from "@/lib/utils"
import { T } from "@/components/site/t"
import type { UserRole } from "@/lib/db"

const roleStyles: Record<UserRole, { label: string; className: string }> = {
  admin: { label: "Admin", className: "bg-amber-500/10 text-amber-400 border border-amber-500/30" },
  operator: { label: "Operator", className: "bg-sky-500/10 text-sky-400 border border-sky-500/30" },
  developer: { label: "Developer", className: "bg-sky-500/10 text-sky-400 border border-sky-500/30" },
  support: { label: "Support", className: "bg-sky-500/10 text-sky-400 border border-sky-500/30" },
  moderator: { label: "Moderator", className: "bg-sky-500/10 text-sky-400 border border-sky-500/30" },
  translator: { label: "Translator", className: "bg-sky-500/10 text-sky-400 border border-sky-500/30" },
  partner: { label: "Partner", className: "bg-green-500/10 text-green-400 border border-green-500/30" },
  supporter: { label: "Supporter", className: "bg-violet-500/10 text-violet-400 border border-violet-500/30" },
  member: { label: "Member", className: "bg-foreground/10 text-foreground/70 border border-border/60" },
}

export function RoleBadge({ role, className }: { role?: string | null; className?: string }) {
  const normalized = (role || "member").toLowerCase() as UserRole
  const style = roleStyles[normalized] ?? roleStyles.member
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold",
        style.className,
        className,
      )}
    >
      <T>{style.label}</T>
    </span>
  )
}
