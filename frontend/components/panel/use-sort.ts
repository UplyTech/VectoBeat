"use client"

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"

const EDGE = 90
const SPEED = 12
const THRESHOLD = 6

/**
 * Sorting by drag, with the mouse anywhere on a row and with a finger on its handle.
 * Rows carry `data-row={index}`, handles `data-handle`. Buttons keep working as buttons.
 */
export function useSort<E extends HTMLElement>(onMove: (_from: number, _to: number) => void) {
  const list = useRef<E>(null)
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const move = useRef(onMove)
  const stop = useRef<() => void>(() => undefined)
  useEffect(() => {
    move.current = onMove
  })
  useEffect(() => () => stop.current(), [])

  const start = (event: ReactPointerEvent) => {
    const target = event.target as HTMLElement
    const handle = target.closest("[data-handle]")
    if (event.button !== 0 || (!handle && (event.pointerType !== "mouse" || target.closest("button, a, input")))) return
    const row = target.closest<HTMLElement>("[data-row]")
    if (!row) return
    const from = Number(row.dataset.row)
    const startY = event.clientY
    let y = startY
    let to = from
    let active = false
    let frame = 0

    const place = () => {
      const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])]
      const above = rows.filter((entry) => {
        const box = entry.getBoundingClientRect()
        return Number(entry.dataset.row) !== from && box.top + box.height / 2 < y
      }).length
      if (above === to) return
      to = above
      setDrag({ from, to })
    }
    const scroll = () => {
      const dock = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--panel-dock")) || 0
      if (y < EDGE) window.scrollBy(0, -SPEED)
      else if (y > window.innerHeight - dock - EDGE) window.scrollBy(0, SPEED)
      place()
      frame = window.requestAnimationFrame(scroll)
    }
    const onPointerMove = (next: PointerEvent) => {
      if (next.pointerId !== event.pointerId) return
      y = next.clientY
      if (active || Math.abs(y - startY) < THRESHOLD) return
      active = true
      document.body.style.userSelect = "none"
      setDrag({ from, to })
      frame = window.requestAnimationFrame(scroll)
    }
    const finish = (drop: boolean) => {
      stop.current()
      if (active && drop && to !== from) move.current(from, to)
    }
    const onUp = (next: PointerEvent) => next.pointerId === event.pointerId && finish(true)
    const onCancel = (next: PointerEvent) => next.pointerId === event.pointerId && finish(false)
    const onKey = (next: KeyboardEvent) => next.key === "Escape" && finish(false)
    stop.current = () => {
      stop.current = () => undefined
      window.cancelAnimationFrame(frame)
      document.body.style.userSelect = ""
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onCancel)
      window.removeEventListener("keydown", onKey)
      setDrag(null)
    }
    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onCancel)
    window.addEventListener("keydown", onKey)
  }

  /** Line above or below the row where the dragged one would land. */
  const mark = (index: number) => {
    if (!drag) return undefined
    if (index === drag.from) return "opacity-40"
    if (index !== drag.to || drag.to === drag.from) return undefined
    return drag.to > drag.from ? "shadow-[0_2px_0_0_var(--primary)]" : "shadow-[0_-2px_0_0_var(--primary)]"
  }
  return { list, start, mark, dragging: drag !== null }
}
