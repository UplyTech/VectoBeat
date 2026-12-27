"use client"

import { useRouter } from "next/navigation"
import { CopyLink } from "./copy-link"
import { CODE_KEY } from "./links"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { useText } from "@/lib/ui-language"
import { MAIN_CONTENT_ID } from "@/lib/site-links"

/** Where a shared link leads. The code waits in this tab until the page with the playlists is open. */
export function SharedPlaylist({ code }: { code: string }) {
  const text = useText()
  const router = useRouter()
  const go = () => {
    try {
      window.sessionStorage.setItem(CODE_KEY, code)
    } catch {
      // Without storage the code can still be pasted by hand.
    }
    router.push("/control-panel")
  }
  return (
    <div>
      <Navigation />
      <main id={MAIN_CONTENT_ID}>
        <PageHeader
          title={text({ en: "Somebody shares a playlist with you.", de: "Jemand teilt eine Playlist mit dir." })}
          intro={text({ en: "Choose your server in the Control Panel and open “Playlists”. The songs are waiting there, and you decide whether to take them over.", de: "Wähle im Control Panel deinen Server und öffne „Playlists“. Dort warten die Songs, und du entscheidest, ob du sie übernimmst." })}
          actions={
            <>
              <button type="button" onClick={go} className="btn btn-lg btn-flow">
                {text({ en: "Open the Control Panel", de: "Control Panel öffnen" })}
              </button>
              <CopyLink content={code} label={text({ en: `Copy code ${code}`, de: `Code ${code} kopieren` })} className="btn btn-lg btn-line" />
            </>
          }
        />
      </main>
      <Footer />
    </div>
  )
}
