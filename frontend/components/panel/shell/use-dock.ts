/** Keeps room for the bar at the bottom. */
import { type RefObject, useEffect } from "react"
import type { Room } from "../room-context"

export const useDock = ({ dock, room, open }: { dock: RefObject<HTMLDivElement | null>; room: Room | null; open: boolean }) => {
  // Notes and small windows stay above the bar at the bottom, and so does whatever has the focus.
  useEffect(() => {
    const element = dock.current
    if (!element) return
    const root = document.documentElement
    const measure = () => {
      root.style.setProperty("--panel-dock", `${element.offsetHeight}px`)
      root.style.scrollPaddingBottom = `${element.offsetHeight + 16}px`
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--panel-dock")
      root.style.scrollPaddingBottom = ""
    }
  }, [room])
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : ""
    return () => {
      document.documentElement.style.overflow = ""
    }
  }, [open])
}
