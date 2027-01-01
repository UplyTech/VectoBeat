"use client"

/** Version and author. */
import { T } from "@/components/site/t"
import type { Dispatch, SetStateAction } from "react"
import type { PluginForm } from "./types"

export const PluginNumbers = ({ formData, setFormData }: { formData: PluginForm; setFormData: Dispatch<SetStateAction<PluginForm>> }) => (
  <div className="grid grid-cols-2 gap-4">
    <div>
      <label htmlFor="form-data-author" className="block text-sm font-medium mb-1"><T>Author</T></label>
      <input id="form-data-author"
        type="text"
        value={formData.author ?? ''}
        onChange={(e) => setFormData({ ...formData, author: e.target.value })}
        className="field" />
    </div>
    <div>
      <label htmlFor="form-data-price" className="block text-sm font-medium mb-1"><T>Price</T></label>
      <input id="form-data-price"
        type="number"
        step="0.01"
        min="0"
        value={formData.price ?? 0}
        onChange={(e) => {
          const val = parseFloat(e.target.value)
          setFormData({ ...formData, price: isNaN(val) ? 0 : val })
        } }
        className="field" />
    </div>
  </div>
)
