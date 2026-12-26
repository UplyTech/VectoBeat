"use client"

import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import { useEffect, useState, useCallback } from "react"
import { apiClient } from "@/lib/api-client"

type BotInstance = {
  id: string
  instanceId: string
  region: string
  status: string
  lastHeartbeat: string
  meta: any | null
}

export function AdminFederationManager() {
  const tr = useTr()
  const [instances, setInstances] = useState<BotInstance[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadInstances = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiClient<BotInstance[]>('/api/admin/federation')
      setInstances(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load instances")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInstances()
  }, [loadInstances])

  const handleDelete = async (id: string, instanceId: string) => {
    if (!window.confirm(tr(`Delete detached instance tracking for ${instanceId}?`))) return
    try {
      await apiClient(`/api/admin/federation?id=${id}`, { method: "DELETE" })
      loadInstances()
    } catch (err) {
      alert(tr("Failed to delete instance"))
    }
  }

  const getStatusColor = (status: string, lastHeartbeat: string) => {
    const heartbeatAge = Date.now() - new Date(lastHeartbeat).getTime()
    if (heartbeatAge > 5 * 60 * 1000) return "bg-red-500/10 text-destructive" // Offline (5+ mins old)
    if (status.toLowerCase() === "online") return "bg-green-500/10 text-green-400"
    if (status.toLowerCase() === "starting") return "bg-amber-500/10 text-amber-400"
    return "bg-foreground/10 text-foreground/60"
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-sans tracking-normal text-lg font-semibold text-foreground"><T>Bot federation network</T></h2>
            <p className="text-xs text-foreground/60">
              <T>View active Bot Instances connected across the federated network.</T>
            </p>
          </div>
          <button
            onClick={loadInstances}
            disabled={loading}
            className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
          >
            <T>{loading ? "Refreshing…" : "Refresh list"}</T>
          </button>
        </div>
        
        {error && <p role="alert" className="text-sm text-destructive"><T>{error}</T></p>}
        
        <div className="grid gap-4 mt-6">
          {instances.map(instance => (
            <div key={instance.id} className="rounded-lg border border-border/50 bg-card p-5 flex flex-col md:flex-row md:items-center gap-6 justify-between transition-colors hover:border-border/60">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-6 flex-1 text-sm">
                <div>
                  <p className="text-xs text-foreground/60 mb-1"><T>Instance ID</T></p>
                  <p className="font-mono font-medium truncate" title={instance.instanceId}>{instance.instanceId.slice(0, 8)}...</p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60 mb-1"><T>Type</T></p>
                  <p className="font-medium">
                    <T>{instance.meta?.shardId !== undefined || instance.meta?.shards !== undefined 
                      ? `Shard ${instance.meta?.shardId ?? 'N/A'}`
                      : "Standalone"}</T>
                  </p>
                  {instance.meta?.clusterId !== undefined && (
                    <p className="text-xs text-foreground/60"><T>Cluster {instance.meta.clusterId}</T></p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-foreground/60 mb-1"><T>Region</T></p>
                  <p className="font-medium flex items-center gap-2">
                    <span className="opacity-80">🌍</span> {instance.region}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60 mb-1"><T>Heartbeat</T></p>
                  <p className="font-medium" title={new Date(instance.lastHeartbeat).toLocaleString()}>
                    {new Date(instance.lastHeartbeat).toLocaleTimeString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60 mb-1"><T>State</T></p>
                  <span className={`px-2 py-0.5 rounded text-sm font-bold inline-flex ${getStatusColor(instance.status, instance.lastHeartbeat)}`}>
                    <T>{Date.now() - new Date(instance.lastHeartbeat).getTime() > 5 * 60 * 1000 ? "OFFLINE" : instance.status}</T>
                  </span>
                </div>
              </div>
              <div>
                <button
                  onClick={() => handleDelete(instance.id, instance.instanceId)}
                  className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors w-full md:w-auto"
                >
                  <T>Detach</T>
                </button>
              </div>
            </div>
          ))}
          {instances.length === 0 && !loading && (
            <div className="rounded-lg border border-border/50 bg-card text-center p-8">
              <p className="text-foreground/60"><T>No instances found in the federation network.</T></p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
