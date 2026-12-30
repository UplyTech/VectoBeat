"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

/** Contents next to the text. The section that is being read is marked. */
export function LegalContents({ label, sections }: { label: string; sections: Array<{ id: string; title: string }> }) {
  const [here, setHere] = useState(sections[0]?.id)
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => entry.isIntersecting && setHere(entry.target.id)), { rootMargin: "-20% 0px -70% 0px" })
    for (const { id } of sections) {
      const section = document.getElementById(id)
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [sections])
  const list = (
    <ol className="space-y-0.5">
      {sections.map(({ id, title }) => (
        <li key={id}>
          <a href={`#${id}`} aria-current={here === id ? "location" : undefined} className={cn("block border-l-2 py-1.5 pl-4 text-[15px] leading-snug", here === id ? "border-primary text-foreground" : "border-border text-foreground/65 hover:text-foreground")}>{title}</a>
        </li>
      ))}
    </ol>
  )
  return (
    <>
      <details className="border-y border-border py-3 lg:hidden">
        <summary className="cursor-pointer font-semibold">{label}</summary>
        <nav aria-label={label} className="pt-3">{list}</nav>
      </details>
      <nav aria-label={label} className="sticky top-24 hidden max-h-[calc(100dvh-8rem)] self-start overflow-y-auto pr-2 lg:block">
        <p className="mb-3 font-semibold">{label}</p>
        {list}
      </nav>
    </>
  )
}
