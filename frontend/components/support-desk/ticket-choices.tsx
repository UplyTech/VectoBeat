"use client"

/** Kind and urgency. */
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"
import { CATEGORY_OPTIONS, PRIORITY_OPTIONS } from "./words"

export const TicketChoices = ({ category, setCategory, priority, setPriority }: {
  category: string
  setCategory: Dispatch<SetStateAction<string>>
  priority: string
  setPriority: Dispatch<SetStateAction<string>>
}) => {
  const tr = useTr()

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm font-medium text-foreground/80">
        <span><T>Reason</T></span>
        <select
          className="field mt-1"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          required
        >
          <option value="" disabled>{tr("Select a reason")}</option>
          {CATEGORY_OPTIONS.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-sm font-medium text-foreground/80">
        <span><T>Priority</T></span>
        <select
          className="field mt-1"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          required
        >
          <option value="" disabled>{tr("Select priority")}</option>
          {PRIORITY_OPTIONS.map((prio) => (
            <option key={prio} value={prio}>
              {prio.charAt(0).toUpperCase() + prio.slice(1)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
