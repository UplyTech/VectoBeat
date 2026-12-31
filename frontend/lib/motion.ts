/** The switch "less motion" in the account. app/layout.tsx puts it on <html> before anything is drawn. */
export const LESS_MOTION_KEY = "vectobeat_less_motion"
const EVENT = "vectobeat:motion"

const wish = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)")

/** True when somebody wants less motion, in the system or in the account. */
export const calm = () => {
  const system = wish()
  return Boolean(system && system.matches) || (typeof document !== "undefined" && document.documentElement.dataset.motion === "less")
}

export const lessMotionChosen = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "less"

export const chooseLessMotion = (less: boolean) => {
  if (less) document.documentElement.dataset.motion = "less"
  else delete document.documentElement.dataset.motion
  try {
    if (less) window.localStorage.setItem(LESS_MOTION_KEY, "1")
    else window.localStorage.removeItem(LESS_MOTION_KEY)
  } catch {
    // Storage blocked: the choice holds until the page is closed.
  }
  window.dispatchEvent(new Event(EVENT))
}

/** Calls back when the answer of `calm()` may have changed. */
export const onMotionChange = (listen: () => void) => {
  const system = wish()
  if (system) system.addEventListener("change", listen)
  window.addEventListener(EVENT, listen)
  return () => {
    if (system) system.removeEventListener("change", listen)
    window.removeEventListener(EVENT, listen)
  }
}

/** Runs before the first paint, so that nothing moves for a moment. */
export const LESS_MOTION_SCRIPT = `try{if(localStorage.getItem("${LESS_MOTION_KEY}")==="1")document.documentElement.dataset.motion="less"}catch(e){}`
