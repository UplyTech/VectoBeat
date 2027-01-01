/** Server and page stand in the address. */
import { useState, useEffect, useCallback } from "react"
import { OLD_TABS } from "./subscription"

export const useAddress = () => {
  const [view, setView] = useState("start")
  const [picking, setPicking] = useState(false)
  const [selectedGuildId, setSelectedGuildId] = useState<string | null>(null)
  // The address carries server and page, so links and the back button work.
  useEffect(() => {
    const read = () => {
      const params = new URLSearchParams(window.location.search)
      const tab = params.get("tab")
      setView(params.get("view") ?? (tab ? (OLD_TABS[tab] ?? "start") : "start"))
      setPicking(!params.get("guild"))
      const guild = params.get("guild")
      if (guild) setSelectedGuildId(guild)
    }
    read()
    window.addEventListener("popstate", read)
    return () => window.removeEventListener("popstate", read)
  }, [])
  const go = useCallback((guild: string | null, nextView: string) => {
    const params = new URLSearchParams(guild ? { guild, view: nextView } : {})
    window.history.pushState(null, "", `/control-panel${guild ? `?${params}` : ""}`)
    setView(nextView)
    setPicking(!guild)
    if (guild) setSelectedGuildId(guild)
  }, [])

  return { selectedGuildId, go, view, picking }
}
