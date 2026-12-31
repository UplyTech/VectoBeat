import { permanentRedirect } from "next/navigation"

/** Plugins live in the Control Panel. Old links keep working. */
export default function PluginsPage() {
  permanentRedirect("/control-panel?tab=marketplace")
}
