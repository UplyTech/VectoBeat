"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { RecordLoader } from "@/components/site/record-loader"
import { Skull } from "@/components/site/skull"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const LONG = 6000

/** A whole page that is loading: the skull nods along to the record. After a while it says what else can be done. */
export function Waiting({ label, className }: { label: string; className?: string }) {
  const text = useText()
  const [long, setLong] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setLong(true), LONG)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div role="status" className={cn("flex flex-col items-center justify-center gap-6 px-5 text-center", className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden className="relative w-40">
        <Skull mood="nod" />
        <RecordLoader className="absolute -bottom-3 -right-9 w-24" />
      </div>
      <p className={cn("max-w-[38ch] text-foreground/75 transition-opacity duration-500", long ? "opacity-100" : "opacity-0")}>
        {long && (
          <>
            {text({ en: "This takes longer than usual. Somebody is still looking for the right record.", de: "Das dauert länger als sonst. Da sucht noch jemand die richtige Platte." })}{" "}
            <Link href="/status" className="font-semibold text-primary underline underline-offset-4">{text({ en: "Is something broken?", de: "Ist etwas kaputt?" })}</Link>
          </>
        )}
      </p>
    </div>
  )
}
