"use client"

/** One file. */
import { T } from "@/components/site/t"
import { useText, useTr } from "@/lib/ui-language"
import type { PluginSource } from "./types"

export const PluginSourceFields = ({ idx, source, handleUpdateSource, handleRemoveSource, handleFileUpload }: {
  idx: number
  source: PluginSource
  handleUpdateSource: (index: number, field: keyof PluginSource, value: any) => void
  handleRemoveSource: (index: number) => void
  handleFileUpload: (index: number, e: React.ChangeEvent<HTMLInputElement>) => void
}) => {
  const text = useText()
  const tr = useTr()

  return (
    <div className="space-y-3 border-t border-border/70 pt-5">
      <div className="flex gap-3 items-start">
        <div className="flex-1 space-y-1">
          <label htmlFor={`source-${idx}-filename`} className="text-xs font-medium text-foreground/70"><T>Filename</T></label>
          <input id={`source-${idx}-filename`}
            type="text"
            value={source.filename}
            onChange={(e) => handleUpdateSource(idx, 'filename', e.target.value)}
            className="field"
            placeholder="main.py" />
        </div>
        <div className="w-32 space-y-1">
          <label htmlFor={`source-${idx}-language`} className="text-xs font-medium text-foreground/70"><T>Language</T></label>
          <select id={`source-${idx}-language`}
            value={source.language}
            onChange={(e) => handleUpdateSource(idx, 'language', e.target.value)}
            className="field"
          >
            <option value="PYTHON">Python</option>
            <option value="JAVASCRIPT">JavaScript</option>
            <option value="TYPESCRIPT">TypeScript</option>
            <option value="LUA">Lua</option>
          </select>
        </div>
        <div className="pt-6">
          <button
            onClick={() => handleRemoveSource(idx)}
            className="p-1.5 text-destructive hover:bg-red-500/10 rounded transition-colors"
            title={text({ en: "Remove script", de: "Skript entfernen" })}
            aria-label={text({ en: `Remove script ${source.filename || idx + 1}`, de: `Skript ${source.filename || idx + 1} entfernen` })}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
          </button>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between items-end">
          <label className="text-xs font-medium text-foreground/70"><T>Content</T></label>
          <div>
            <input
              type="file"
              id={`file-upload-${idx}`}
              className="peer sr-only"
              onChange={(e) => handleFileUpload(idx, e)} />
            <label
              htmlFor={`file-upload-${idx}`}
              className="flex min-h-6 cursor-pointer items-center gap-1 rounded text-xs text-primary hover:underline peer-focus-visible:outline-2 peer-focus-visible:outline-primary"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
              <T>Upload file</T>
            </label>
          </div>
        </div>
        <textarea aria-label={`${tr("Content")}: ${source.filename || idx + 1}`}
          value={source.content}
          onChange={(e) => handleUpdateSource(idx, 'content', e.target.value)}
          className="field font-mono min-h-[150px]"
          placeholder={text({ en: "Paste your script code here...", de: "Füge hier den Code deines Skripts ein ..." })}
          spellCheck={false} />
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id={`entry-${idx}`}
          checked={source.entryPoint}
          onChange={(e) => {
            handleUpdateSource(idx, 'entryPoint', e.target.checked)
          } }
          className="rounded border-border bg-background text-primary focus:ring-primary/50" />
        <label htmlFor={`entry-${idx}`} className="text-sm cursor-pointer select-none">
          {text({ en: "Starts first", de: "Startet zuerst" })}
        </label>
      </div>
    </div>
  )
}
