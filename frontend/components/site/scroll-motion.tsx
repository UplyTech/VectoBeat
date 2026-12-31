"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { calm } from "@/lib/motion"

const MOVING = ".word:not(.word-now), .piece, nav[data-site] ~ main :is(h2, h3, li, figure, details, article, dl > div)"

/** Browsers that cannot tie animations to scrolling get the same entrance once, when something comes into view. */
export function ScrollMotion() {
  const path = usePathname()
  useEffect(() => {
    if (calm() || CSS.supports("animation-timeline: view()")) return
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      entry.target.removeAttribute("data-wait")
      observer.unobserve(entry.target)
    }), { rootMargin: "0px 0px -8% 0px" })
    document.querySelectorAll(MOVING).forEach((element) => {
      if (element.closest("form, .article-text, .prose, [data-still]") || element.getBoundingClientRect().top < window.innerHeight) return
      element.setAttribute("data-wait", "")
      observer.observe(element)
    })
    return () => {
      observer.disconnect()
      document.querySelectorAll("[data-wait]").forEach((element) => element.removeAttribute("data-wait"))
    }
  }, [path])
  return null
}
