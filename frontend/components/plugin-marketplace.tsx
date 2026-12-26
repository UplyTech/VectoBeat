"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Download, Search, ShieldCheck, Star, Trash2 } from "lucide-react"
import { Empty } from "@/components/panel/ui"
import { useUndo } from "@/components/panel/undo"
import { RecordLoader } from "@/components/site/record-loader"
import { T } from "@/components/site/t"
import { apiClient } from "@/lib/api-client"
import { useText } from "@/lib/ui-language"

type Plugin = {
  id: string
  name: string
  description: string | null
  version: string
  author: string
  downloads: number
  rating: number
  verified: boolean
  price: string
  installed?: boolean
}

/** The menu shows "Plugins" only once there are any. */
export function usePluginsOffered() {
  const [offered, setOffered] = useState(false)
  useEffect(() => {
    apiClient<Plugin[]>("/api/plugins")
      .then((plugins) => setOffered(Array.isArray(plugins) && plugins.length > 0))
      .catch(() => undefined)
  }, [])
  return offered
}

export function PluginMarketplace({ guildId }: { guildId: string }) {
  const text = useText()
  const { say } = useUndo()
  /** null: the list could not be loaded */
  const [plugins, setPlugins] = useState<Plugin[] | null>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [search, setSearch] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setPlugins(await apiClient<Plugin[]>(`/api/plugins?guildId=${guildId}`))
    } catch {
      setPlugins(null)
    } finally {
      setLoading(false)
    }
  }, [guildId])
  useEffect(() => void load(), [load])

  const change = async (plugin: Plugin, install: boolean, quiet = false) => {
    setBusy(plugin.id)
    setFailed(null)
    try {
      await apiClient("/api/plugins/install", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pluginId: plugin.id, guildId, action: install ? "install" : "uninstall" }) })
      setPlugins((old) => old?.map((entry) => (entry.id === plugin.id ? { ...entry, installed: install } : entry)) ?? null)
      if (!quiet) say(install ? text({ en: `${plugin.name} is installed`, de: `${plugin.name} ist installiert` }) : text({ en: `${plugin.name} is removed`, de: `${plugin.name} ist entfernt` }), () => change(plugin, !install, true))
    } catch {
      setFailed(plugin.id)
    } finally {
      setBusy(null)
    }
  }

  if (loading) return <div className="flex justify-center py-20"><RecordLoader /></div>
  if (!plugins) {
    return (
      <div role="alert">
        <Empty title={text({ en: "The list cannot be reached", de: "Die Liste ist nicht erreichbar" })} action={<button type="button" onClick={() => void load()} className="btn btn-line">{text({ en: "Try again", de: "Noch einmal versuchen" })}</button>}>
          {text({ en: "Your installed plugins keep working.", de: "Deine installierten Plugins laufen weiter." })}
        </Empty>
      </div>
    )
  }
  if (!plugins.length) {
    return (
      <Empty title={text({ en: "No plugins yet", de: "Noch keine Plugins" })} action={<Link href="/forum" className="btn btn-line">{text({ en: "Suggest a plugin", de: "Plugin vorschlagen" })}</Link>}>
        {text({ en: "Tell us what your server is missing. The first ones come from such wishes.", de: "Sag uns, was deinem Server fehlt. Aus solchen Wünschen entstehen die ersten." })}
      </Empty>
    )
  }
  const needle = search.trim().toLowerCase()
  const shown = plugins.filter((plugin) => `${plugin.name} ${plugin.description ?? ""}`.toLowerCase().includes(needle))
  return (
    <>
      <div className="relative mb-6 md:w-80">
        <Search aria-hidden size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/55" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label={text({ en: "Search plugins", de: "Plugins suchen" })} placeholder={text({ en: "Search plugins", de: "Plugins suchen" })} className="field pl-11" />
      </div>
      {shown.length === 0 && <p className="text-foreground/70">{text({ en: `No plugin matches “${search.trim()}”.`, de: `Kein Plugin passt zu „${search.trim()}“.` })}</p>}
      <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((plugin) => (
          <li key={plugin.id} className="flex flex-col rounded-xl border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-sans text-lg font-semibold tracking-normal">{plugin.name}</h2>
              {plugin.verified && <span className="flex shrink-0 items-center gap-1.5 text-sm text-sky-400"><ShieldCheck aria-hidden size={16} /> {text({ en: "Checked", de: "Geprüft" })}</span>}
            </div>
            <p className="mt-0.5 flex gap-3 text-sm text-foreground/60"><span>{text({ en: `by ${plugin.author}`, de: `von ${plugin.author}` })}</span> <span>{text({ en: `Version ${plugin.version}`, de: `Version ${plugin.version}` })}</span></p>
            {plugin.description && <p className="mt-3 line-clamp-4 text-foreground/75"><T>{plugin.description}</T></p>}
            <p className="mt-auto flex items-center gap-4 pt-4 text-sm text-foreground/65">
              <span className="flex items-center gap-1.5"><Download aria-hidden size={15} /> <span className="sr-only">{text({ en: "Installed", de: "Installiert" })}</span> {plugin.downloads}</span>
              {plugin.rating > 0 && <span className="flex items-center gap-1.5"><Star aria-hidden size={15} className="text-amber-400" /> <span className="sr-only">{text({ en: "Rating", de: "Bewertung" })}</span> {plugin.rating}</span>}
              <span className="ml-auto font-semibold text-foreground">{plugin.price}</span>
            </p>
            <button type="button" disabled={busy !== null} onClick={() => void change(plugin, !plugin.installed)} className="btn btn-line mt-4 disabled:opacity-50">
              {plugin.installed ? <Trash2 aria-hidden size={17} /> : <Download aria-hidden size={17} />}
              {busy === plugin.id ? text({ en: "One moment …", de: "Einen Moment …" }) : plugin.installed ? text({ en: "Remove", de: "Entfernen" }) : text({ en: "Install", de: "Installieren" })}
            </button>
            {failed === plugin.id && <p role="alert" className="mt-3 text-red-400">{text({ en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." })}</p>}
          </li>
        ))}
      </ul>
    </>
  )
}
