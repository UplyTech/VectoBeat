/** Who is signed in. */
import { useText } from "@/lib/ui-language"
import { useState } from "react"

export const usePerson = (say: (message: string, undo?: () => unknown) => void) => {
  const text = useText()

  const [formData, setFormData] = useState({
    email: "",
    username: "",
    phone: "",
    discordId: "",
  })
  const [authToken, setAuthToken] = useState<string | null>(null)
  const [profileMeta, setProfileMeta] = useState<{ username: string; displayName: string; avatarUrl: string | null }>({
    username: "",
    displayName: "",
    avatarUrl: null,
  })

  /** "Saved", with a way back unless this already was the way back. */
  const saved = (back?: () => unknown) => say(back ? text({ en: "Saved.", de: "Gespeichert." }) : text({ en: "Back to how it was.", de: "Wieder wie vorher." }), back)

  return { formData, authToken, setAuthToken, setFormData, saved, setProfileMeta, profileMeta }
}
