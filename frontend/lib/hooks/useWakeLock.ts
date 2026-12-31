"use client"

import { useEffect, useState } from "react"

/** Keeps the screen on while the page is open and visible. Returns false on devices that cannot do that. */
export function useWakeLock(wanted: boolean) {
  const [works, setWorks] = useState(true)
  useEffect(() => {
    if (!wanted) return
    if (!("wakeLock" in navigator)) return setWorks(false)
    let lock: WakeLockSentinel | null = null
    let gone = false
    const ask = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return
      try {
        lock = await navigator.wakeLock.request("screen")
        if (gone) void lock.release()
        else setWorks(true)
      } catch {
        // For example a nearly empty battery.
        if (!gone) setWorks(false)
      }
    }
    void ask()
    // The browser lets go of it whenever the page is in the background.
    document.addEventListener("visibilitychange", ask)
    return () => {
      gone = true
      document.removeEventListener("visibilitychange", ask)
      void lock?.release().catch(() => undefined)
    }
  }, [wanted])
  return works
}
