"use client"

/** The files of a plugin. */
import { T } from "@/components/site/t"
import type { PluginForm, PluginSource } from "./types"
import { PluginSourceFields } from "./plugin-source-fields"

export const PluginSources = ({ handleAddSource, formData, handleUpdateSource, handleRemoveSource, handleFileUpload }: {
  handleAddSource: () => void
  formData: PluginForm
  handleUpdateSource: (index: number, field: keyof PluginSource, value: any) => void
  handleRemoveSource: (index: number) => void
  handleFileUpload: (index: number, e: React.ChangeEvent<HTMLInputElement>) => void
}) => (
  <div className="pt-4 border-t border-border/60">
    <div className="flex justify-between items-center mb-4">
      <h3 className="text-lg font-semibold"><T>Scripts</T></h3>
      <button
        onClick={handleAddSource}
        type="button" className="btn btn-sm btn-line"
      >
        <T>Add script</T>
      </button>
    </div>

    <div className="space-y-6">
      {formData.sources.map((source, idx) => (
        <PluginSourceFields key={idx} idx={idx} source={source} handleUpdateSource={handleUpdateSource} handleRemoveSource={handleRemoveSource} handleFileUpload={handleFileUpload} />
      ))}
      {formData.sources.length === 0 && (
        <div className="text-center py-8 border border-dashed border-border/60 rounded-lg text-foreground/60 text-sm">
          <T>No scripts added yet. Click &quot;Add Script&quot; to get started.</T>
        </div>
      )}
    </div>
  </div>
)
