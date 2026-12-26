"use client"

import { T } from "@/components/site/t"
import { useEffect, useState, useCallback } from "react"
import { apiClient } from "@/lib/api-client"

type DataExportRequest = {
  id: string
  discordId: string
  status: string
  downloadUrl: string | null
  expiresAt: string | null
  createdAt: string
}

export function AdminComplianceManager() {
  const [requests, setRequests] = useState<DataExportRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadRequests = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiClient<DataExportRequest[]>('/api/admin/compliance/export-requests')
      setRequests(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requests")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="export-logs" className="font-sans tracking-normal text-lg font-semibold text-foreground"><T>Data export logs</T></h2>
            <p className="text-xs text-foreground/60">
              <T>Review GDPR Trust & Safety Compliance Mode exports requested by users.</T>
            </p>
          </div>
          <button
            onClick={loadRequests}
            disabled={loading}
            className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
          >
            <T>{loading ? "Refreshing…" : "Refresh"}</T>
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive"><T>{error}</T></p>}
        
        <div tabIndex={0} role="group" aria-labelledby="export-logs" className="space-y-3 max-h-[500px] overflow-y-auto pr-2 muted-scroll">
          {requests.map(req => (
            <div key={req.id} className="rounded-lg border border-border/50 bg-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="font-semibold text-sm"><T>Discord ID: {req.discordId}</T></p>
                <p className="text-xs text-foreground/60"><T>Requested on: {new Date(req.createdAt).toLocaleString()}</T></p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`px-2 py-0.5 rounded-full text-sm font-semibold ${req.status === 'completed' ? 'bg-primary/10 text-primary' : 'bg-foreground/10 text-foreground/60'}`}>
                  <T>{req.status}</T>
                </span>
              </div>
            </div>
          ))}
          {requests.length === 0 && !loading && (
            <p className="text-sm text-foreground/60"><T>No compliance exports found.</T></p>
          )}
          {loading && (
            <p className="text-sm text-foreground/60"><T>Loading export logs...</T></p>
          )}
        </div>
      </section>
    </div>
  )
}
