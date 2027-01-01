"use client"

/** Name and key. */
import { T } from "@/components/site/t"
import type { Dispatch, SetStateAction } from "react"
import type { PluginForm } from "./types"

export const PluginHead = ({ formData, setFormData }: { formData: PluginForm; setFormData: Dispatch<SetStateAction<PluginForm>> }) => (
  <div className="grid grid-cols-2 gap-4">
    <div>
      <label htmlFor="form-data-name" className="block text-sm font-medium mb-1"><T>Name</T></label>
      <input id="form-data-name"
        type="text"
        value={formData.name ?? ''}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
        className="field" />
    </div>
    <div>
      <label htmlFor="form-data-version" className="block text-sm font-medium mb-1"><T>Version</T></label>
      <input id="form-data-version"
        type="text"
        value={formData.version ?? ''}
        onChange={(e) => setFormData({ ...formData, version: e.target.value })}
        className="field" />
    </div>
  </div>
)
