"use client"

/** Title and code for sharing. */
import { useState } from "react"
import { Pencil } from "lucide-react"
import { CopyLink } from "../copy-link"
import { useBot } from "../use-bot"
import { useText } from "@/lib/ui-language"

export function ShareCode({ guildId, name }: { guildId: string; name: string }) {
  const text = useText()
  const { value, error } = useBot<{ code: string; days: number }>(guildId, "playlist-share", { data: { name } })
  if (error) return <p className="p-3 text-amber-300">{error}</p>
  return (
    <div className="grid gap-3 p-3">
      <p className="font-mono text-2xl font-semibold tracking-wide">{value?.code ?? "…"}</p>
      {value && (
        <span className="flex flex-wrap gap-2">
          <CopyLink content={value.code} label={text({ en: "Copy code", de: "Code kopieren" })} />
          <CopyLink path={`/playlist/${value.code}`} label={text({ en: "Copy link", de: "Link kopieren" })} />
        </span>
      )}
      <p className="text-base text-foreground/70">{text({ en: "Whoever has the code can copy the playlist to their server for 30 days, as it is now. Nobody's name is in it.", de: "Wer den Code hat, kann die Playlist 30 Tage lang so, wie sie jetzt ist, auf seinen Server kopieren. Namen stehen keine darin." })}</p>
    </div>
  )
}

export function Title({ title, onRename }: { title: string; onRename: (_title: string) => Promise<boolean> }) {
  const text = useText()
  const [draft, setDraft] = useState<string | null>(null)
  if (draft === null) {
    return (
      <h2 className="flex min-w-0 items-center gap-1 text-2xl font-extrabold sm:text-3xl">
        <span className="truncate pb-1">{title}</span>
        <button type="button" onClick={() => setDraft(title)} aria-label={text({ en: `Rename ${title}`, de: `${title} umbenennen` })} className="flex size-11 shrink-0 items-center justify-center text-foreground/60 hover:text-foreground">
          <Pencil size={17} />
        </button>
      </h2>
    )
  }
  const save = async () => {
    const next = draft.trim()
    if (!next || next === title || (await onRename(next))) setDraft(null)
  }
  return (
    <form
      className="flex max-w-md flex-1 gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <input autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Escape" && setDraft(null)} maxLength={50} aria-label={text({ en: "New name", de: "Neuer Name" })} className="field" />
      <button type="submit" className="btn btn-line">{text({ en: "Rename", de: "Umbenennen" })}</button>
    </form>
  )
}
