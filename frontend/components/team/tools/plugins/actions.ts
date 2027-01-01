/** Saves and deletes. */
import type { Dispatch, SetStateAction } from "react"
import { apiClient } from "@/lib/api-client"
import type { PluginForm } from "./types"

export const pluginActions = ({ formData, setModalOpen, fetchPlugins, setProblem, describe }: {
  formData: PluginForm
  setModalOpen: Dispatch<SetStateAction<boolean>>
  fetchPlugins: () => Promise<void>
  setProblem: Dispatch<SetStateAction<string | null>>
  describe: (error: unknown) => string
}) => {
  const handleSave = async () => {
    try {
      const payload = {
        ...formData,
        configSchema: {
          requirements: {
            dedicatedShard: formData.requiresDedicatedInstance
          }
        }
      }
      
      const method = formData.id ? 'PUT' : 'POST'
      await apiClient<any>('/api/admin/plugins', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      
      setModalOpen(false)
      fetchPlugins()
    } catch (e) {
      setProblem(describe(e))
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await apiClient<any>(`/api/admin/plugins?id=${id}`, { method: 'DELETE' })
      fetchPlugins()
    } catch (e) {
      setProblem(describe(e))
    }
  }

  return { handleDelete, handleSave }
}
