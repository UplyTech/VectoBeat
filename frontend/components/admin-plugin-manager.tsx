
import { ModalBox } from "@/components/ui/modal-box"
import { T } from "@/components/site/t"
import { useState, useEffect } from 'react'
import { useText, useTr } from "@/lib/ui-language"
import { apiClient } from '@/lib/api-client'

interface PluginSource {
  id?: string
  language: 'PYTHON' | 'JAVASCRIPT' | 'TYPESCRIPT' | 'LUA'
  filename: string
  content: string
  entryPoint: boolean
}

interface Plugin {
  id: string
  name: string
  description: string
  version: string
  author: string
  price: number
  downloads: number
  rating: number
  verified: boolean
  enabled: boolean
  configSchema?: any
  sources?: PluginSource[]
  createdAt: string
  updatedAt: string
}

export function AdminPluginManager() {
  const text = useText()
  const tr = useTr()
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  
  // Form state
  const [formData, setFormData] = useState<{
    id: string
    name: string
    description: string
    version: string
    author: string
    price: number
    verified: boolean
    enabled: boolean
    requiresDedicatedInstance: boolean
    sources: PluginSource[]
  }>({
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

  useEffect(() => {
    fetchPlugins()
  }, [])

  const fetchPlugins = async () => {
    try {
      setLoading(true)
      const data = await apiClient<Plugin[]>('/api/admin/plugins')
      setPlugins(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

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
      console.error(e)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await apiClient<any>(`/api/admin/plugins?id=${id}`, { method: 'DELETE' })
      setConfirmDeleteId(null)
      fetchPlugins()
    } catch (e) {
      console.error(e)
    }
  }

  if (loading) return <div className="text-foreground/70"><T>Loading plugins...</T></div>

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold"><T>Plugin management</T></h2>
        <button 
          onClick={handleCreate}
          className="btn btn-sm btn-flow"
        >
          <T>Add plugin</T>
        </button>
      </div>

      <div className="border border-border/60 rounded-lg overflow-hidden bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-foreground/70">
            <tr>
              <th className="p-4 font-medium"><T>Name</T></th>
              <th className="p-4 font-medium"><T>Version</T></th>
              <th className="p-4 font-medium"><T>Author</T></th>
              <th className="p-4 font-medium"><T>Status</T></th>
              <th className="p-4 font-medium"><T>Requirements</T></th>
              <th className="p-4 font-medium text-right"><T>Actions</T></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {plugins.map((plugin) => (
              <tr key={plugin.id} className="hover:bg-muted/30 transition-colors">
                <td className="p-4">
                  <div className="font-semibold">{plugin.name}</div>
                  <div className="text-xs text-foreground/60 truncate max-w-[200px]">{plugin.description}</div>
                </td>
                <td className="p-4 text-foreground/70">{plugin.version}</td>
                <td className="p-4 text-foreground/70">{plugin.author}</td>
                <td className="p-4">
                  <div className="flex gap-2">
                    {plugin.enabled ? (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400"><T>Enabled</T></span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-500/10 text-destructive"><T>Disabled</T></span>
                    )}
                    {plugin.verified && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-sky-500/10 text-sky-400"><T>Verified</T></span>
                    )}
                  </div>
                </td>
                <td className="p-4 text-xs text-foreground/60">
                  {plugin.configSchema?.requirements?.dedicatedShard ? (
                    <span className="text-amber-400 font-medium"><T>Dedicated shard</T></span>
                  ) : (
                    "Standard"
                  )}
                </td>
                <td className="p-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button 
                      onClick={() => handleEdit(plugin)}
                      className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                    >
                      <T>Edit</T>
                    </button>
                    <button 
                      onClick={() => setConfirmDeleteId(plugin.id)}
                      className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                    >
                      <T>Delete</T>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {plugins.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-foreground/60">
                  <T>No plugins found. Create one to get started.</T>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <ModalBox onClose={() => setModalOpen(false)} aria-label={tr(formData.id ? "Edit plugin" : "Add plugin")} className="rounded-lg border border-border/50 bg-card w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="font-sans tracking-normal text-lg font-semibold mb-4"><T>{formData.id ? 'Edit plugin' : 'Add plugin'}</T></h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="form-data-name" className="block text-sm font-medium mb-1"><T>Name</T></label>
                  <input id="form-data-name" 
                    type="text" 
                    value={formData.name ?? ''}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="form-data-version" className="block text-sm font-medium mb-1"><T>Version</T></label>
                  <input id="form-data-version" 
                    type="text" 
                    value={formData.version ?? ''}
                    onChange={(e) => setFormData({...formData, version: e.target.value})}
                    className="field"
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="form-data-description" className="block text-sm font-medium mb-1"><T>Description</T></label>
                <textarea id="form-data-description" 
                  value={formData.description ?? ''}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="field h-24"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="form-data-author" className="block text-sm font-medium mb-1"><T>Author</T></label>
                  <input id="form-data-author" 
                    type="text" 
                    value={formData.author ?? ''}
                    onChange={(e) => setFormData({...formData, author: e.target.value})}
                    className="field"
                  />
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
                      setFormData({...formData, price: isNaN(val) ? 0 : val})
                    }}
                    className="field"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={formData.enabled ?? true}
                    onChange={(e) => setFormData({...formData, enabled: e.target.checked})}
                    className="rounded border-border bg-muted/50 text-primary focus:ring-primary/50"
                  />
                  <span className="text-sm"><T>Enabled</T></span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={formData.verified ?? false}
                    onChange={(e) => setFormData({...formData, verified: e.target.checked})}
                    className="rounded border-border bg-muted/50 text-primary focus:ring-primary/50"
                  />
                  <span className="text-sm"><T>Verified</T></span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={formData.requiresDedicatedInstance ?? false}
                    onChange={(e) => setFormData({...formData, requiresDedicatedInstance: e.target.checked})}
                    className="rounded border-border bg-muted/50 text-primary focus:ring-primary/50"
                  />
                  <span className="text-sm"><T>Requires dedicated shard/bot instance</T></span>
                  <span className="text-xs text-foreground/60 ml-1"><T>(Isolation)</T></span>
                </label>
              </div>

              <div className="pt-4 border-t border-border/60">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold"><T>Scripts</T></h3>
                  <button
                    onClick={handleAddSource}
                    className="px-3 py-1.5 bg-secondary text-secondary-foreground rounded-md text-sm hover:bg-secondary/80 transition-colors"
                  >
                    <T>Add script</T>
                  </button>
                </div>
                
                <div className="space-y-6">
                  {formData.sources.map((source, idx) => (
                    <div key={idx} className="rounded-lg border border-border/50 bg-card p-4 bg-muted/30 space-y-3">
                      <div className="flex gap-3 items-start">
                        <div className="flex-1 space-y-1">
                          <label htmlFor={`source-${idx}-filename`} className="text-xs font-medium text-foreground/70"><T>Filename</T></label>
                          <input id={`source-${idx}-filename`}
                            type="text"
                            value={source.filename}
                            onChange={(e) => handleUpdateSource(idx, 'filename', e.target.value)}
                            className="field"
                            placeholder="main.py"
                          />
                        </div>
                        <div className="w-32 space-y-1">
                          <label htmlFor={`source-${idx}-language`} className="text-xs font-medium text-foreground/70"><T>Language</T></label>
                          <select id={`source-${idx}-language`}
                            value={source.language}
                            onChange={(e) => handleUpdateSource(idx, 'language', e.target.value)}
                            className="field"
                          >
                            <option value="PYTHON">Python</option>
                            <option value="JAVASCRIPT">JavaScript</option>
                            <option value="TYPESCRIPT">TypeScript</option>
                            <option value="LUA">Lua</option>
                          </select>
                        </div>
                        <div className="pt-6">
                          <button
                            onClick={() => handleRemoveSource(idx)}
                            className="p-1.5 text-destructive hover:bg-red-500/10 rounded transition-colors"
                            title={text({ en: "Remove script", de: "Skript entfernen" })}
                            aria-label={text({ en: `Remove script ${source.filename || idx + 1}`, de: `Skript ${source.filename || idx + 1} entfernen` })}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between items-end">
                          <label className="text-xs font-medium text-foreground/70"><T>Content</T></label>
                          <div>
                            <input
                              type="file"
                              id={`file-upload-${idx}`}
                              className="peer sr-only"
                              onChange={(e) => handleFileUpload(idx, e)}
                            />
                            <label
                              htmlFor={`file-upload-${idx}`}
                              className="flex min-h-6 cursor-pointer items-center gap-1 rounded text-xs text-primary hover:underline peer-focus-visible:outline-2 peer-focus-visible:outline-primary"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                              <T>Upload file</T>
                            </label>
                          </div>
                        </div>
                        <textarea aria-label={`${tr("Content")}: ${source.filename || idx + 1}`}
                          value={source.content}
                          onChange={(e) => handleUpdateSource(idx, 'content', e.target.value)}
                          className="field font-mono min-h-[150px]"
                          placeholder={text({ en: "Paste your script code here...", de: "Füge hier den Code deines Skripts ein ..." })}
                          spellCheck={false}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={`entry-${idx}`}
                          checked={source.entryPoint}
                          onChange={(e) => {
                            // Ensure only one entry point if needed, or allow multiple?
                            // Usually one entry point per plugin logic, but let's allow flexibility or auto-uncheck others.
                            // For now, simple toggle.
                             const newSources = formData.sources.map((s, i) => ({
                               ...s,
                               entryPoint: i === idx ? e.target.checked : s.entryPoint // Allow multiple or independent? Let's assume independent for now, but usually one main.
                             }))
                             // Actually, let's enforce single entry point for simplicity if it makes sense, 
                             // but the schema doesn't enforce it. Let's just update the current one.
                             handleUpdateSource(idx, 'entryPoint', e.target.checked)
                          }}
                          className="rounded border-border bg-background text-primary focus:ring-primary/50"
                        />
                        <label htmlFor={`entry-${idx}`} className="text-sm cursor-pointer select-none">
                          <T>Entry point (main script)</T>
                        </label>
                      </div>
                    </div>
                  ))}
                  {formData.sources.length === 0 && (
                    <div className="text-center py-8 border border-dashed border-border/60 rounded-lg text-foreground/60 text-sm">
                      <T>No scripts added yet. Click &quot;Add Script&quot; to get started.</T>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button 
                onClick={() => setModalOpen(false)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button 
                onClick={handleSave}
                className="btn btn-sm btn-flow"
              >
                <T>Save plugin</T>
              </button>
            </div>
          </ModalBox>
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <ModalBox onClose={() => setConfirmDeleteId(null)} aria-label={tr("Delete plugin?")} className="rounded-lg border border-border/50 bg-card w-full max-w-sm p-6">
            <h2 className="font-sans tracking-normal text-lg font-semibold mb-2"><T>Delete plugin?</T></h2>
            <p className="text-foreground/70 mb-6 text-sm"><T>Are you sure you want to delete this plugin? This cannot be undone.</T></p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setConfirmDeleteId(null)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button 
                onClick={() => handleDelete(confirmDeleteId)}
                className="px-4 py-2 bg-red-500 text-white rounded-lg font-semibold hover:bg-red-500 transition-colors"
              >
                <T>Delete</T>
              </button>
            </div>
          </ModalBox>
        </div>
      )}
    </div>
  )
}
