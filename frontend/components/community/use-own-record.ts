"use client"

import { useEffect, useState } from "react"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { RECORDS, type RecordId } from "@/lib/community/achievements"

/** The record that the signed-in person has won and chosen, for the player. Black until it is known. */
export function useOwnRecord() {
  const ask = usePanelRequest()
  const [record, setRecord] = useState<RecordId>("black")
  useEffect(() => {
    let stale = false
    ask<{ design: { record: RecordId } }>("/api/community/profile").then(({ design }) => !stale && setRecord(design.record), () => undefined)
    return () => {
      stale = true
    }
  }, [ask])
  return { id: record, ...RECORDS[record] }
}
