/** Whether somebody is signed in. */
import { type Dispatch, type SetStateAction, useEffect } from "react"
import { apiClient } from "@/lib/api-client"

export const useLogin = ({ setIsLoggedIn, setUserProfile }: {
  setIsLoggedIn: Dispatch<SetStateAction<boolean>>
  setUserProfile: Dispatch<SetStateAction<{ id?: string; name?: string; email?: string; }>>
}) => {
  useEffect(() => {
    const checkLoginStatus = async () => {
      try {
        const data = await apiClient<any>("/api/verify-session", {
          credentials: "include",
        })
        setIsLoggedIn(Boolean(data?.authenticated))
        if (data?.authenticated) {
          setUserProfile({
            id: data.id || data.discordId || "",
            name: data.displayName || data.username || "",
            email: data.email || "",
          })
        } else {
          setUserProfile({})
        }
      } catch {
        setIsLoggedIn(false)
        setUserProfile({})
      }
    }
    checkLoginStatus()
  }, [])
}
