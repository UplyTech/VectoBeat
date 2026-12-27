"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Check, Flag, Trash2 } from "lucide-react"
import { useText } from "@/lib/ui-language"
import { ReportButton } from "./report-button"
import { useCommunity } from "./use-community"

type Props = { threadId: string; postId: string; isQuestion: boolean; solution: boolean; mayMark: boolean; mayDelete: boolean; mine: boolean; signedIn: boolean }

/** Small line below a post: best answer, delete, report. */
export function PostTools({ threadId, postId, isQuestion, solution, mayMark, mayDelete, mine, signedIn }: Props) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  const act = async (work: () => Promise<void>) => {
    setBusy(true)
    setFailed(null)
    try {
      await work()
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }
  const mark = () => act(async () => {
    await ask("/api/forum/posts", { method: "PATCH", data: { threadId, postId: solution ? "" : postId } })
    router.refresh()
  })
  const remove = () => act(async () => {
    const { threadGone } = await ask<{ threadGone: boolean }>("/api/forum/posts", { method: "DELETE", data: { postId } })
    if (threadGone) router.push("/forum")
    router.refresh()
  })

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-[15px]">
      {mayMark && !isQuestion && (
        <button type="button" disabled={busy} onClick={() => void mark()} className="inline-flex min-h-9 items-center gap-1.5 font-medium text-primary hover:underline disabled:opacity-60">
          <Check size={17} aria-hidden /> {solution ? text({ en: "Not the best answer after all", de: "Doch nicht die beste Antwort" }) : text({ en: "This helped", de: "Das hat geholfen" })}
        </button>
      )}
      {mayDelete && (
        <button type="button" disabled={busy} onClick={() => (sure ? void remove() : setSure(true))} onBlur={() => setSure(false)} className="inline-flex min-h-9 items-center gap-1.5 text-foreground/60 hover:text-foreground disabled:opacity-60">
          <Trash2 size={15} aria-hidden /> {sure ? text({ en: "Really delete?", de: "Wirklich löschen?" }) : text({ en: "Delete", de: "Löschen" })}
        </button>
      )}
      {signedIn && !mine && <ReportButton kind={isQuestion ? "thread" : "post"} id={isQuestion ? threadId : postId} />}
      {!signedIn && <Link href="/contact" className="inline-flex min-h-9 items-center gap-1.5 text-foreground/60 hover:text-foreground"><Flag size={15} aria-hidden /> {text({ en: "Report", de: "Melden" })}</Link>}
      {failed && <span role="alert" className="text-amber-300">{failed}</span>}
    </div>
  )
}
