"use client"

import { ModalBox } from "@/components/ui/modal-box"
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import { useEffect, useState, useCallback } from "react"
import { apiClient } from "@/lib/api-client"

type EnterpriseSetting = {
  id: string
  guildId: string
  domain: string | null
  ssoEnabled: boolean
  ssoProvider: string | null
  ssoConfig: any | null
  branding: any | null
  createdAt: string
}

export function AdminEnterpriseManager() {
  const tr = useTr()
  const [settings, setSettings] = useState<EnterpriseSetting[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  
  const [formData, setFormData] = useState({
    id: "",
    guildId: "",
    domain: "",
    ssoEnabled: false,
    ssoProvider: "Okta",
    ssoConfig: "{}",
    branding: "{}"
  })

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiClient<EnterpriseSetting[]>('/api/admin/enterprise')
      setSettings(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load enterprise settings")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleEdit = (setting: EnterpriseSetting) => {
    setFormData({
      id: setting.id,
      guildId: setting.guildId,
      domain: setting.domain || "",
      ssoEnabled: setting.ssoEnabled,
      ssoProvider: setting.ssoProvider || "Okta",
      ssoConfig: setting.ssoConfig ? JSON.stringify(setting.ssoConfig, null, 2) : "{}",
      branding: setting.branding ? JSON.stringify(setting.branding, null, 2) : "{}"
    })
    setModalOpen(true)
  }

  const handleCreate = () => {
    setFormData({
      id: "",
      guildId: "",
      domain: "",
      ssoEnabled: false,
      ssoProvider: "Okta",
      ssoConfig: "{}",
      branding: "{}"
    })
    setModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm(tr("Delete this enterprise configuration?"))) return
    try {
      await apiClient(`/api/admin/enterprise?id=${id}`, { method: "DELETE" })
      loadSettings()
    } catch (err) {
      alert(tr("Failed to delete"))
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      let parsedConfig = null
      let parsedBranding = null
      
      if (formData.ssoConfig.trim()) parsedConfig = JSON.parse(formData.ssoConfig)
      if (formData.branding.trim()) parsedBranding = JSON.parse(formData.branding)

      await apiClient('/api/admin/enterprise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guildId: formData.guildId,
          domain: formData.domain.trim() || null,
          ssoEnabled: formData.ssoEnabled,
          ssoProvider: formData.ssoProvider.trim() || null,
          ssoConfig: parsedConfig,
          branding: parsedBranding
        })
      })
      setModalOpen(false)
      loadSettings()
    } catch (err) {
      alert(tr("Validation error. Ensure JSON fields are formatted correctly."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-sans tracking-normal text-lg font-semibold text-foreground"><T>Enterprise configurations</T></h2>
            <p className="text-xs text-foreground/60">
              <T>Manage SSO/SAML integrations and white-label branding for Enterprise servers.</T>
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={loadSettings}
              disabled={loading}
              className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
            >
              <T>{loading ? "Refreshing…" : "Refresh"}</T>
            </button>
            <button
              onClick={handleCreate}
              className="btn btn-sm btn-flow"
            >
              <T>Add configuration</T>
            </button>
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive"><T>{error}</T></p>}
        
        <div className="border border-border/40 rounded-lg overflow-hidden bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-foreground/70">
              <tr>
                <th className="p-4 font-medium"><T>Server ID</T></th>
                <th className="p-4 font-medium"><T>Domain</T></th>
                <th className="p-4 font-medium"><T>SSO</T></th>
                <th className="p-4 font-medium"><T>Branding</T></th>
                <th className="p-4 font-medium text-right"><T>Actions</T></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {settings.map(setting => (
                <tr key={setting.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-4 font-mono text-xs">{setting.guildId}</td>
                  <td className="p-4">{setting.domain || <span className="text-foreground/60 italic"><T>None</T></span>}</td>
                  <td className="p-4">
                    <span className={`px-2 py-0.5 rounded-full text-sm font-semibold tracking-wide ${setting.ssoEnabled ? 'bg-primary/10 text-primary' : 'bg-foreground/10 text-foreground/60'}`}>
                      <T>{setting.ssoEnabled ? setting.ssoProvider || "Enabled" : "Disabled"}</T>
                    </span>
                  </td>
                  <td className="p-4 text-xs">
                    <T>{setting.branding ? "Configured" : "Default"}</T>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-2">
                       <button 
                        onClick={() => handleEdit(setting)}
                        className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                      >
                        <T>Edit</T>
                      </button>
                      <button 
                        onClick={() => handleDelete(setting.id)}
                        className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                      >
                        <T>Delete</T>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {settings.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-foreground/60">
                    <T>No enterprise configurations found.</T>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {loading && (
             <p className="text-sm text-center p-8 text-foreground/60"><T>Loading data...</T></p>
          )}
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-hidden">
          <ModalBox onClose={() => setModalOpen(false)} aria-label={tr(formData.id ? "Edit Enterprise settings" : "New Enterprise settings")} className="w-full max-w-lg bg-background border border-border/80 shadow-2xl flex flex-col max-h-[90vh] rounded-lg">
            <div className="px-6 py-4 border-b border-border/60">
              <h2 className="font-sans tracking-normal text-lg font-semibold"><T>{formData.id ? "Edit Enterprise settings" : "New Enterprise settings"}</T></h2>
            </div>
            
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-6 py-4 space-y-4 muted-scroll">
              <div>
                <label htmlFor="form-data-guild-id" className="text-sm font-semibold mb-1 block"><T>Server ID</T></label>
                <input id="form-data-guild-id" 
                  type="text" 
                  value={formData.guildId}
                  onChange={(e) => setFormData({...formData, guildId: e.target.value})}
                  className="field"
                  required
                />
              </div>

              <div>
                <label htmlFor="form-data-domain" className="text-sm font-semibold mb-1 block"><T>Custom domain (optional)</T></label>
                <input id="form-data-domain" 
                  type="text" 
                  value={formData.domain}
                  onChange={(e) => setFormData({...formData, domain: e.target.value})}
                  placeholder={tr("e.g. portal.company.com")}
                  className="field"
                />
              </div>

              <div className="flex items-center gap-3">
                <input 
                  type="checkbox" 
                  id="sso-toggle"
                  checked={formData.ssoEnabled}
                  onChange={(e) => setFormData({...formData, ssoEnabled: e.target.checked})}
                  className="rounded border-border text-primary focus:ring-primary/50 scale-110"
                />
                <label htmlFor="sso-toggle" className="text-sm font-semibold cursor-pointer select-none"><T>Enable SSO (SAML/OIDC)</T></label>
              </div>

              {formData.ssoEnabled && (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
                  <div>
                    <label htmlFor="form-data-sso-provider" className="text-sm font-semibold mb-1 block"><T>Provider name</T></label>
                    <select id="form-data-sso-provider"
                      value={formData.ssoProvider}
                      onChange={(e) => setFormData({...formData, ssoProvider: e.target.value})}
                      className="field"
                    >
                      <option value="Okta">{tr("Okta")}</option>
                      <option value="AzureAD">{tr("Azure AD")}</option>
                      <option value="Auth0">{tr("Auth0")}</option>
                      <option value="GoogleWorkspace">{tr("Google Workspace")}</option>
                      <option value="Custom">{tr("Custom / other")}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="form-data-sso-config" className="text-sm font-semibold mb-1 block"><T>SSO JSON configuration</T></label>
                    <textarea id="form-data-sso-config" 
                      value={formData.ssoConfig}
                      onChange={(e) => setFormData({...formData, ssoConfig: e.target.value})}
                      className="field font-mono"
                      rows={4}
                      placeholder="{}"
                    />
                  </div>
                </div>
              )}

               <div>
                <label htmlFor="form-data-branding" className="text-sm font-semibold mb-1 block"><T>Branding JSON configuration</T></label>
                <p className="text-xs text-foreground/60 mb-2"><T>Example:</T> <code>{`{ "logo": "url", "colors": { "primary": "#ffaa00" } }`}</code></p>
                <textarea id="form-data-branding" 
                  value={formData.branding}
                  onChange={(e) => setFormData({...formData, branding: e.target.value})}
                  className="field font-mono"
                  rows={4}
                />
              </div>
            </form>

            <div className="px-6 py-4 border-t border-border/60 flex justify-end gap-3 align-center">
              <button 
                type="button"
                onClick={() => setModalOpen(false)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button 
                 onClick={handleSave}
                 disabled={saving}
                 className="btn btn-sm btn-flow"
                >
                <T>{saving ? "Saving..." : "Save configuration"}</T>
              </button>
            </div>
          </ModalBox>
        </div>
      )}
    </div>
  )
}
