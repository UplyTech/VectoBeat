"use client"

import { useText } from "@/lib/ui-language"

/** First stop of the Tab key: past the menu, straight to the content of the page. */
export function SkipLink() {
  const text = useText()
  return (
    <a
      href="#main"
      className="skip-link"
      onClick={(event) => {
        event.preventDefault()
        const main = document.querySelector<HTMLElement>("main")
        if (!main) return
        main.tabIndex = -1
        main.focus()
      }}
    >
      {text({ en: "Skip to content", de: "Zum Inhalt springen" })}
    </a>
  )
}
