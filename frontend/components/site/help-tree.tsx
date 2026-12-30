"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { HELP_TREE } from "@/lib/help-tree"
import { useText } from "@/lib/ui-language"

/** Two or three taps to the solution, for everybody who does not know what to search for. */
export function HelpTree() {
  const text = useText()
  const [path, setPath] = useState(["start"])
  const head = useRef<HTMLHeadingElement>(null)
  const moved = path.length > 1
  const node = HELP_TREE[path[path.length - 1]]
  useEffect(() => {
    if (moved) head.current?.focus()
  }, [path, moved])

  return (
    <section aria-label={text({ en: "Find the solution step by step", de: "Schritt für Schritt zur Lösung" })} className="rounded-2xl bg-[#2a1156] p-6 text-white sm:p-10">
      {moved && (
        <button type="button" onClick={() => setPath(path.slice(0, -1))} className="mb-4 inline-flex min-h-10 items-center gap-2 text-[#e4d8ff] hover:text-white">
          <ArrowLeft aria-hidden size={18} /> {text({ en: "One step back", de: "Ein Schritt zurück" })}
        </button>
      )}
      <h2 ref={head} tabIndex={-1} className="text-2xl font-extrabold outline-none sm:text-3xl">{"question" in node ? text(node.question) : text({ en: "Try this", de: "Versuch das" })}</h2>
      {"question" in node ? (
        <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {node.options.map((option) => (
            <li key={option.label.en}>
              <button type="button" onClick={() => setPath([...path, option.to])} className="min-h-14 w-full rounded-xl bg-white/10 px-5 py-3 text-left text-lg font-medium hover:bg-white/20">{text(option.label)}</button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-4 max-w-[60ch] text-lg text-[#e4d8ff]">{text(node.answer.text)}</p>
          {node.answer.command && <p className="mt-5"><code className="rounded-lg bg-black/35 px-4 py-2.5 font-mono text-lg">{node.answer.command}</code></p>}
          <p className="mt-7 flex flex-wrap items-center gap-3">
            {node.answer.link && <Link href={node.answer.link.href} className="btn btn-flow">{text(node.answer.link.label)}</Link>}
            <button type="button" onClick={() => setPath(["start"])} className="btn btn-line">{text({ en: "Start again", de: "Von vorn" })}</button>
          </p>
        </>
      )}
    </section>
  )
}
