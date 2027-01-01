"use client"

/** A new playlist. */
import { useState, type FormEvent } from "react"
import { ListPlus } from "lucide-react"
import { CODE_KEY } from "../links"
import { Popover } from "../popover"
import { useText } from "@/lib/ui-language"

/** The code of a shared playlist whose link was opened just before. It is used once. */
export const waitingCode = () => {
  try {
    const code = window.sessionStorage.getItem(CODE_KEY)
    window.sessionStorage.removeItem(CODE_KEY)
    return code
  } catch {
    return null
  }
}

export function NewPlaylist({ onCreate }: { onCreate: (_name: string, _empty: boolean) => Promise<boolean> }) {
  const text = useText()
  const [name, setName] = useState("")
  return (
    <Popover label={text({ en: "New playlist", de: "Neue Playlist" })} title={false} align="right" button={<><ListPlus size={18} /> {text({ en: "New playlist", de: "Neue Playlist" })}</>} buttonClass="btn btn-line">
      {(close) => {
        const create = async (empty: boolean) => {
          if (name.trim() && (await onCreate(name.trim(), empty))) {
            setName("")
            close()
          }
        }
        return (
          <form onSubmit={(event: FormEvent) => { event.preventDefault(); void create(false) }} className="grid gap-2.5 p-2">
            <input autoFocus value={name} onChange={(event) => setName(event.target.value)} required maxLength={50} aria-label={text({ en: "Name of the playlist", de: "Name der Playlist" })} placeholder={text({ en: "Name, for example Friday", de: "Name, zum Beispiel Freitag" })} className="field" />
            <button type="submit" disabled={!name.trim()} className="btn btn-flow disabled:opacity-50">{text({ en: "With what is playing now", de: "Mit dem, was gerade läuft" })}</button>
            <button type="button" disabled={!name.trim()} onClick={() => void create(true)} className="btn btn-line disabled:opacity-50">{text({ en: "Empty, I add songs myself", de: "Leer, ich fülle sie selbst" })}</button>
          </form>
        )
      }}
    </Popover>
  )
}
