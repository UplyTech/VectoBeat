import { Plus } from "lucide-react"
import type { FaqEntry } from "@/lib/faq"
import { T } from "./t"

/** Questions that open in place. The answers stay in the page, so search engines read them too. */
export function Faq({ items }: { items: FaqEntry[] }) {
  return (
    <div className="border-t border-border">
      {items.map((item) => (
        <details key={item.question} className="group border-b border-border">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-semibold transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
            <span>
              <T>{item.question}</T>
            </span>
            <Plus size={22} className="shrink-0 text-primary transition-transform group-open:rotate-45" />
          </summary>
          <p className="max-w-[70ch] pb-6 text-lg leading-relaxed text-foreground/70">
            <T>{item.answer}</T>
          </p>
        </details>
      ))}
    </div>
  )
}
