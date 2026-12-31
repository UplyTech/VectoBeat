"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { LanguageSwitch } from "@/components/site/language-switch"

/** A narrow page without the menus of the site, for people who came through a link. */
export function PlainPage({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 py-6 sm:px-8">
      <header className="flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="VectoBeat">
          <Image src="/logo.png" alt="" width={40} height={40} priority />
          <span className="font-display text-xl font-extrabold">VectoBeat</span>
        </Link>
        <LanguageSwitch />
      </header>
      <main className="flex-1 py-10 sm:py-14">{children}</main>
    </div>
  )
}

/** One statement with one thing to do. */
export function Notice({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div>
      <h1 className="text-4xl font-extrabold sm:text-5xl">{title}</h1>
      {children && <p className="mt-4 max-w-[52ch] text-lg text-foreground/75">{children}</p>}
      {action && <div className="mt-7">{action}</div>}
    </div>
  )
}
