/** The fields of the window. */
import { useState } from "react"
import type { PluginForm, Plugin, PluginSource } from "./types"

export const usePluginForm = () => {
  const [modalOpen, setModalOpen] = useState(false)
  // Form state
  const [formData, setFormData] = useState<PluginForm>










({
    id: '',
    name: '',
    description: '',
    version: '1.0.0',
    author: 'VectoBeat',
    price: 0,
    verified: false,
    enabled: true,
    requiresDedicatedInstance: false,
    sources: []
  })

  const handleEdit = (plugin: Plugin) => {
    setFormData({
      id: plugin.id,
      name: plugin.name ?? '',
      description: plugin.description ?? '',
      version: plugin.version ?? '1.0.0',
      author: plugin.author ?? '',
      price: plugin.price !== undefined && plugin.price !== null ? Number(plugin.price) : 0,
      verified: plugin.verified ?? false,
      enabled: plugin.enabled ?? true,
      requiresDedicatedInstance: plugin.configSchema?.requirements?.dedicatedShard ?? false,
      sources: plugin.sources?.map(s => ({
        id: s.id,
        language: s.language as any,
        filename: s.filename,
        content: s.content,
        entryPoint: s.entryPoint
      })) ?? []
    })
    setModalOpen(true)
  }

  const handleCreate = () => {
    setFormData({
      id: '',
      name: '',
      description: '',
      version: '1.0.0',
      author: 'VectoBeat',
      price: 0,
      verified: false,
      enabled: true,
      requiresDedicatedInstance: false,
      sources: []
    })
    setModalOpen(true)
  }

  const handleAddSource = () => {
    setFormData({
      ...formData,
      sources: [
        ...formData.sources,
        {
          language: 'PYTHON',
          filename: 'main.py',
          content: '',
          entryPoint: formData.sources.length === 0 // Auto-set first as entry point
        }
      ]
    })
  }

  const handleRemoveSource = (index: number) => {
    const newSources = [...formData.sources]
    newSources.splice(index, 1)
    setFormData({ ...formData, sources: newSources })
  }

  const handleUpdateSource = (index: number, field: keyof PluginSource, value: any) => {
    const newSources = [...formData.sources]
    newSources[index] = { ...newSources[index], [field]: value }
    setFormData({ ...formData, sources: newSources })
  }

  const handleFileUpload = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result as string
      const newSources = [...formData.sources]
      newSources[index] = { 
        ...newSources[index], 
        content,
        filename: file.name
      }
      setFormData({ ...formData, sources: newSources })
    }
    reader.readAsText(file)
  }

  return {
    formData, setModalOpen, handleCreate, handleEdit, modalOpen, setFormData,
    handleAddSource, handleUpdateSource, handleRemoveSource, handleFileUpload,
  }
}
