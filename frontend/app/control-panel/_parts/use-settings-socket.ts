/** The open line for changes of settings. */
import { useState, useEffect } from "react"
import { io, type Socket } from "socket.io-client"
import { apiClient } from "@/lib/api-client"
import { socketAuthCallback } from "@/lib/socket-client-auth"

export const useSettingsSocket = () => {
  const [settingsSocket, setSettingsSocket] = useState<Socket | null>(null)
  useEffect(() => {
    let active = true
    let socket: Socket | null = null

    const connect = async () => {
      try {
        await apiClient<any>("/api/init-socket")
        socket = io({ path: "/api/socket", auth: socketAuthCallback })
        if (!active) {
          socket.disconnect()
          return
        }
        setSettingsSocket(socket)
      } catch (error) {
        console.error("[VectoBeat] Failed to connect settings socket:", error)
      }
    }

    void connect()

    return () => {
      active = false
      if (socket) {
        socket.disconnect()
      }
    }
  }, [])

  return settingsSocket
}
