"use client"

import { useEffect, useState } from "react"
import { clockOf, seasonAt, type Season } from "@/lib/season"

/** Null on ordinary days, and until the browser has said what day it is for the visitor. */
export function useSeason(): Season | null {
  const [season, setSeason] = useState<Season | null>(null)
  useEffect(() => setSeason(seasonAt(clockOf(window.location.search))), [])
  return season
}
