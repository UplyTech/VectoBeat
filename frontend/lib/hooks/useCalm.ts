"use client"

import { useSyncExternalStore } from "react"
import { calm, onMotionChange } from "@/lib/motion"

/** Whether this visitor wants less motion. False while the server draws the page. */
export const useCalm = () => useSyncExternalStore(onMotionChange, calm, () => false)
