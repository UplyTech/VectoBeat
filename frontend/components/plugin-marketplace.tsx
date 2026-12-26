"use client"

import { RecordLoader } from "@/components/site/record-loader"
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Search, Download, Star, ShieldCheck, Loader2, Trash2 } from "lucide-react"
import { useEffect, useState } from "react"
import { apiClient } from "@/lib/api-client"

interface Plugin {
  id: string
  name: string
  description: string | null
  version: string
  author: string
  downloads: number
  rating: number
  verified: boolean
  price: string
  installed?: boolean
}

interface PluginMarketplaceProps {
  guildId: string | null
}

export function PluginMarketplace({ guildId }: PluginMarketplaceProps) {
  const tr = useTr()
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)
  const [search, setSearch] = useState("")

  useEffect(() => {
    // If no guild selected, we can still fetch plugins, but without installation status
    const url = guildId ? `/api/plugins?guildId=${guildId}` : "/api/plugins"
    setLoading(true)
    apiClient<Plugin[]>(url)
      .then((data) => {
        setPlugins(data)
      })
      .catch((err) => {
        console.error(err)
      })
      .finally(() => setLoading(false))
  }, [guildId])

  const handleAction = async (pluginId: string, action: "install" | "uninstall") => {
    if (!guildId) {
      // Should not happen if button is disabled, but good safety check
      return
    }
    setProcessing(pluginId)
    try {
      await apiClient<any>("/api/plugins/install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pluginId, guildId, action }),
      })

      // Update local state
      setPlugins((prev) =>
        prev.map((p) => (p.id === pluginId ? { ...p, installed: action === "install" } : p)),
      )
    } catch (error) {
      console.error(error)
      // Ideally show a toast notification here
    } finally {
      setProcessing(null)
    }
  }

  const filteredPlugins = plugins.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input aria-label={tr("Search plugins...")}
            placeholder={tr("Search plugins...")}
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {!guildId && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 text-primary p-4 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" />
          <span><T>Select a server from the settings tab to manage installations.</T></span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <RecordLoader />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPlugins.map((plugin) => (
            <Card key={plugin.id} className="flex flex-col border-border/50 bg-card/40">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{plugin.name}</CardTitle>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>v{plugin.version}</span>
                      <span>•</span>
                      <span>{plugin.author}</span>
                    </div>
                  </div>
                  {plugin.verified && (
                    <Badge variant="secondary" className="bg-sky-500/10 text-sky-400 hover:bg-sky-500/10 text-sm h-5">
                      <ShieldCheck className="h-3 w-3 mr-1" /> <T>Verified</T>
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <p className="text-sm text-muted-foreground mb-4 line-clamp-3">
                  <T>{plugin.description || "No description available."}</T>
                </p>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center">
                    <Download className="h-3 w-3 mr-1" />
                    {plugin.downloads}
                  </div>
                  <div className="flex items-center">
                    <Star className="h-3 w-3 mr-1 fill-yellow-500 text-amber-400" />
                    {plugin.rating}
                  </div>
                  <div className="font-medium text-foreground ml-auto">
                    {plugin.price}
                  </div>
                </div>
              </CardContent>
              <CardFooter className="pt-0">
                {plugin.installed ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-red-500/30 hover:bg-red-500/10 hover:text-destructive text-destructive"
                    disabled={!!processing || !guildId}
                    onClick={() => handleAction(plugin.id, "uninstall")}
                  >
                    {processing === plugin.id ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-2" />
                    ) : (
                      <Trash2 className="h-3 w-3 mr-2" />
                    )}
                    <T>Uninstall</T>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={!!processing || !guildId}
                    onClick={() => handleAction(plugin.id, "install")}
                  >
                    {processing === plugin.id ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-2" />
                    ) : (
                      <Download className="h-3 w-3 mr-2" />
                    )}
                    <T>Install</T>
                  </Button>
                )}
              </CardFooter>
            </Card>
          ))}
          {filteredPlugins.length === 0 && (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              <T>No plugins found matching your search.</T>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
