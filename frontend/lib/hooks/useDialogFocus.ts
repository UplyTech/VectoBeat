"use client"

import { useEffect, useRef } from "react"

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

/** Dialogs that are open right now. Only the one on top reacts to the keyboard. */
const stack: symbol[] = []

/**
 * Keyboard behaviour of a dialog or full-screen menu: Tab stays inside, Escape closes,
 * and afterwards the focus is back where it came from. Put the returned ref on the box.
 */
export function useDialogFocus<E extends HTMLElement>(open: boolean, onClose: () => void, { moveFocus = true, closeWhen }: { moveFocus?: boolean; /** Media query that makes the dialog pointless, e.g. a wide screen. */ closeWhen?: string } = {}) {
  const box = useRef<E>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const id = Symbol("dialog")
    stack.push(id)
    const before = document.activeElement as HTMLElement | null
    if (moveFocus && !box.current?.contains(before)) box.current?.focus({ preventScroll: true })

    const onKey = (event: KeyboardEvent) => {
      if (stack.at(-1) !== id || !box.current) return
      if (event.key === "Escape") {
        event.preventDefault()
        close.current()
        return
      }
      if (event.key !== "Tab") return
      const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.getClientRects().length > 0)
      if (items.length === 0) return event.preventDefault()
      const at = items.indexOf(document.activeElement as HTMLElement)
      if (event.shiftKey ? at <= 0 : at === -1 || at === items.length - 1) {
        // From the box itself, Tab goes on to its first control in the normal way.
        if (!event.shiftKey && document.activeElement === box.current) return
        event.preventDefault()
        items[event.shiftKey ? items.length - 1 : 0].focus()
      }
    }
    const query = closeWhen ? window.matchMedia(closeWhen) : null
    const onQuery = () => query?.matches && close.current()
    document.addEventListener("keydown", onKey)
    query?.addEventListener("change", onQuery)
    return () => {
      document.removeEventListener("keydown", onKey)
      query?.removeEventListener("change", onQuery)
      stack.splice(stack.indexOf(id), 1)
      const now = document.activeElement
      if (before?.isConnected && (!now || now === document.body || box.current?.contains(now) || !now.isConnected)) before.focus({ preventScroll: true })
    }
  }, [open, moveFocus, closeWhen])

  return box
}
