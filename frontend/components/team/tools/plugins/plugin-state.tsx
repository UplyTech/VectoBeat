"use client"

/** State and what it needs. */
import type { Dispatch, SetStateAction } from "react"
import { useText } from "@/lib/ui-language"
import type { PluginForm } from "./types"

export const PluginState = ({ formData, setFormData }: { formData: PluginForm; setFormData: Dispatch<SetStateAction<PluginForm>> }) => {
  const text = useText()

  return (
    <div className="space-y-2 pt-2">
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={formData.enabled ?? true}
          onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
          className="rounded border-border bg-muted/50 text-primary focus:ring-primary/50" />
        <span className="text-sm">{text({ en: "Switched on", de: "Eingeschaltet" })}</span>
      </label>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={formData.verified ?? false}
          onChange={(e) => setFormData({ ...formData, verified: e.target.checked })}
          className="rounded border-border bg-muted/50 text-primary focus:ring-primary/50" />
        <span className="text-sm">{text({ en: "Checked by us", de: "Von uns geprüft" })}</span>
      </label>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={formData.requiresDedicatedInstance ?? false}
          onChange={(e) => setFormData({ ...formData, requiresDedicatedInstance: e.target.checked })}
          className="rounded border-border bg-muted/50 text-primary focus:ring-primary/50" />
        <span className="text-sm">{text({ en: "Needs a bot of its own", de: "Braucht einen eigenen Bot" })}</span>
      </label>
    </div>
  )
}
