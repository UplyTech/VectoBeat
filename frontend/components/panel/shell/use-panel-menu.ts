/** Open, folded and arranged as somebody likes it. */
import { useEffect, useRef, useState } from "react"
import { EMPTY_MENU, menuKey, parseMenu, type MenuPrefs } from "../menu-order"
import { useRoom } from "../room-context"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { COLLAPSED_KEY, type PanelGroup } from "./types"

export const usePanelMenu = (groups: PanelGroup[], active: string) => {
  const [collapsed, setCollapsed] = useState(false)
  const [open, setOpen] = useState(false)
  const room = useRoom()
  const userId = room?.userId
  const [prefs, setPrefs] = useState<MenuPrefs>(EMPTY_MENU)
  const [editing, setEditing] = useState(false)
  const dock = useRef<HTMLDivElement>(null)
  const dialog = useDialogFocus<HTMLDivElement>(open, () => setOpen(false), { closeWhen: "(min-width: 1024px)" })
  const current = groups.flatMap((group) => group.items).find((item) => item.id === active)

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSED_KEY) === "1")
    } catch {
      // private mode: the sidebar starts open
    }
  }, [])
  useEffect(() => {
    if (!userId) return
    try {
      setPrefs(parseMenu(window.localStorage.getItem(menuKey(userId))))
    } catch {
      // private mode: the menu stays as it comes
    }
  }, [userId])
  const savePrefs = (next: MenuPrefs) => {
    setPrefs(next)
    try {
      if (userId) window.localStorage.setItem(menuKey(userId), JSON.stringify(next))
    } catch {
      // private mode: only for this visit
    }
  }

  return { dock, room, open, setCollapsed, collapsed, setOpen, prefs, setEditing, current, dialog, editing, savePrefs }
}
