"use client"

/** Prepared answers for moderators. */
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import type { Dispatch, SetStateAction } from "react"

export const MacroBar = ({ toolkitStage, selectedMacroId, setSelectedMacroId, toolkitMacros, applyMacro, toolkitBadges }: {
  toolkitStage: "alpha" | "beta" | null
  selectedMacroId: string
  setSelectedMacroId: Dispatch<SetStateAction<string>>
  toolkitMacros: { id: string; label: string; body: string }[]
  applyMacro: () => void
  toolkitBadges: { id: string; label: string; description?: string }[]
}) => {
  const tr = useTr()

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/50 bg-card p-3 text-sm text-foreground/70">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-foreground font-semibold"><T>Moderator toolkit</T></span>
        {toolkitStage ? (
          <span
            className={`rounded-full px-2 py-1 text-sm font-semibold ${toolkitStage === "alpha"
                ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                : "bg-sky-500/10 text-sky-400 border border-sky-500/30"}`}
          >
            <T>{toolkitStage === "alpha" ? "Alpha" : "Beta"}</T>
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <select aria-label={tr("Select a macro")}
          value={selectedMacroId}
          onChange={(e) => setSelectedMacroId(e.target.value)}
          className="field"
        >
          <option value="">{tr("Select a macro")}</option>
          {toolkitMacros.map((macro) => (
            <option key={macro.id} value={macro.id}>
              {tr(macro.label)}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={applyMacro}
          className="btn btn-sm btn-line"
          disabled={!selectedMacroId}
        >
          <T>Insert macro</T>
        </button>
      </div>
      {toolkitBadges.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {toolkitBadges.map((badge) => (
            <span
              key={badge.id}
              className="rounded-full bg-green-500/10 px-2 py-1 text-sm font-semibold text-green-400 border border-green-500/30"
              title={badge.description}
            >
              <T>{badge.label}</T>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
