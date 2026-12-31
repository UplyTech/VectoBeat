"use client"

import { Empty } from "@/components/panel/ui"
import { AreaHeader, Line, SureButton, useProblem } from "../parts"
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

export function PluginsTool() {
  const text = useText()
  const tr = useTr()
  const describe = useProblem()
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  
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
      setProblem(describe(e))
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

  return (
    <>
      <AreaHeader area="plugins" actions={<button type="button" onClick={handleCreate} className="btn btn-flow">{text({ en: "Add a plugin", de: "Plugin hinzufügen" })}</button>} />
      {problem && <p role="alert" className="mb-5 text-amber-300">{problem}</p>}
      {loading && <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {!loading && plugins.length === 0 && <Empty title={text({ en: "No plugin yet", de: "Noch kein Plugin" })}>{text({ en: "Servers see this page only once there is a plugin.", de: "Server sehen diese Seite erst, wenn es ein Plugin gibt." })}</Empty>}
      <ul>
        {plugins.map((plugin) => (
          <Line
            key={plugin.id}
            title={`${plugin.name} ${plugin.version}`}
            side={
              <>
                <button type="button" onClick={() => handleEdit(plugin)} className="btn btn-sm btn-line">{text({ en: "Change", de: "Ändern" })}</button>
                <SureButton question={text({ en: "Delete it on all servers?", de: "Auf allen Servern löschen?" })} yes={text({ en: "Delete", de: "Löschen" })} onYes={() => handleDelete(plugin.id)}>{text({ en: "Delete", de: "Löschen" })}</SureButton>
              </>
            }
          >
            {plugin.description}
            <span className="block">
              {text({ en: "by ", de: "von " })}{plugin.author}, {plugin.enabled ? text({ en: "switched on", de: "eingeschaltet" }) : <span className="text-amber-300">{text({ en: "switched off", de: "ausgeschaltet" })}</span>}, {plugin.verified ? text({ en: "checked by us", de: "von uns geprüft" }) : text({ en: "not checked yet", de: "noch nicht geprüft" })}
            </span>
          </Line>
        ))}
      </ul>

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
                  <span className="text-sm">{text({ en: "Switched on", de: "Eingeschaltet" })}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={formData.verified ?? false}
                    onChange={(e) => setFormData({...formData, verified: e.target.checked})}
                    className="rounded border-border bg-muted/50 text-primary focus:ring-primary/50"
                  />
                  <span className="text-sm">{text({ en: "Checked by us", de: "Von uns geprüft" })}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={formData.requiresDedicatedInstance ?? false}
                    onChange={(e) => setFormData({...formData, requiresDedicatedInstance: e.target.checked})}
                    className="rounded border-border bg-muted/50 text-primary focus:ring-primary/50"
                  />
                  <span className="text-sm">{text({ en: "Needs a bot of its own", de: "Braucht einen eigenen Bot" })}</span>
                </label>
              </div>

              <div className="pt-4 border-t border-border/60">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold"><T>Scripts</T></h3>
                  <button
                    onClick={handleAddSource}
                    type="button" className="btn btn-sm btn-line"
                  >
                    <T>Add script</T>
                  </button>
                </div>
                
                <div className="space-y-6">
                  {formData.sources.map((source, idx) => (
                    <div key={idx} className="space-y-3 border-t border-border/70 pt-5">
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
                             handleUpdateSource(idx, 'entryPoint', e.target.checked)
                          }}
                          className="rounded border-border bg-background text-primary focus:ring-primary/50"
                        />
                        <label htmlFor={`entry-${idx}`} className="text-sm cursor-pointer select-none">
                          {text({ en: "Starts first", de: "Startet zuerst" })}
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
      )}
    </>
  )
}
