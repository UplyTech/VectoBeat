"use client"

/** The window of a plugin. */
import { ModalBox } from "@/components/ui/modal-box"
import { T } from "@/components/site/t"
import type { Dispatch, SetStateAction } from "react"
import { useTr } from "@/lib/ui-language"
import type { PluginForm, PluginSource } from "./types"
import { PluginHead } from "./plugin-head"
import { PluginNumbers } from "./plugin-numbers"
import { PluginState } from "./plugin-state"
import { PluginSources } from "./plugin-sources"

export const PluginWindow = ({
  modalOpen, setModalOpen, formData, setFormData, handleAddSource, handleUpdateSource,
  handleRemoveSource, handleFileUpload, handleSave,
}: {
  modalOpen: boolean
  setModalOpen: Dispatch<SetStateAction<boolean>>
  formData: PluginForm
  setFormData: Dispatch<SetStateAction<PluginForm>>
  handleAddSource: () => void
  handleUpdateSource: (index: number, field: keyof PluginSource, value: any) => void
  handleRemoveSource: (index: number) => void
  handleFileUpload: (index: number, e: React.ChangeEvent<HTMLInputElement>) => void
  handleSave: () => Promise<void>
}) => {
  const tr = useTr()

  return (
    <>{modalOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
        <ModalBox onClose={() => setModalOpen(false)} aria-label={tr(formData.id ? "Edit plugin" : "Add plugin")} className="rounded-lg border border-border/50 bg-card w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
          <h2 className="font-sans tracking-normal text-lg font-semibold mb-4"><T>{formData.id ? 'Edit plugin' : 'Add plugin'}</T></h2>
          <div className="space-y-4">
            <PluginHead formData={formData} setFormData={setFormData} />

            <div>
              <label htmlFor="form-data-description" className="block text-sm font-medium mb-1"><T>Description</T></label>
              <textarea id="form-data-description"
                value={formData.description ?? ''}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="field h-24" />
            </div>

            <PluginNumbers formData={formData} setFormData={setFormData} />

            <PluginState formData={formData} setFormData={setFormData} />

            <PluginSources {...{ handleAddSource, formData, handleUpdateSource, handleRemoveSource, handleFileUpload }} />
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setModalOpen(false)}
              type="button" className="btn btn-line"
            >
              <T>Cancel</T>
            </button>
            <button
              onClick={handleSave}
              type="button" className="btn btn-flow"
            >
              <T>Save plugin</T>
            </button>
          </div>
        </ModalBox>
      </div>
    )}</>
  )
}
