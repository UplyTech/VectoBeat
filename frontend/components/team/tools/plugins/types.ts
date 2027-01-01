/** What a plugin is. */

export type PluginForm = { id: string; name: string; description: string; version: string; author: string; price: number; verified: boolean; enabled: boolean; requiresDedicatedInstance: boolean; sources: PluginSource[] }

export interface PluginSource {
  id?: string
  language: 'PYTHON' | 'JAVASCRIPT' | 'TYPESCRIPT' | 'LUA'
  filename: string
  content: string
  entryPoint: boolean
}

export interface Plugin {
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
