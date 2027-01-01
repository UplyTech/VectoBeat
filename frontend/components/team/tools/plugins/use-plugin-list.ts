/** All plugins. */
import { useProblem } from "@/components/team/parts"
import { useState, useEffect } from "react"
import { apiClient } from "@/lib/api-client"
import type { Plugin } from "./types"

export const usePluginList = () => {
  const describe = useProblem()
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [loading, setLoading] = useState(true)
  const [problem, setProblem] = useState<string | null>(null)
  
  useEffect(() => {
    fetchPlugins()
  }, [])

  const fetchPlugins = async () => {
    try {
      setLoading(true)
      const data = await apiClient<Plugin[]>('/api/admin/plugins')
      setPlugins(data)
    } catch (e) {
      setProblem(describe(e))
    } finally {
      setLoading(false)
    }
  }

  return { fetchPlugins, setProblem, describe, problem, loading, plugins }
}
