/**
 * The overlay for a stream (OBS "Browser" source): cover, title and artist on a
 * transparent ground. A page of its own without the frame of the website, so
 * that nothing else ever shows up in a stream.
 * ?side=right puts it on the right, ?cover=0 leaves the picture out.
 */
const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<title>VectoBeat</title>
<style>
  html, body { margin: 0; height: 100%; background: transparent; overflow: hidden }
  body { font-family: "Geist", "Segoe UI", system-ui, sans-serif; color: #fff; display: flex; align-items: flex-end; padding: 24px; box-sizing: border-box }
  #song { display: flex; align-items: center; gap: 18px; max-width: 640px; padding: 14px 24px 14px 14px; border-radius: 14px; background: rgba(14, 9, 20, .86); opacity: 0; transform: translateY(16px); transition: opacity .5s, transform .5s }
  #song.on { opacity: 1; transform: none }
  .right { margin-left: auto }
  img { width: 84px; height: 84px; border-radius: 8px; object-fit: cover; flex: none }
  img[hidden] { display: none }
  div div { min-width: 0 }
  b, span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
  b { font-size: 28px; line-height: 1.2 }
  span { font-size: 20px; opacity: .78; margin-top: 2px }
  i { display: block; height: 4px; margin-top: 10px; border-radius: 2px; background: rgba(255, 255, 255, .2) }
  i u { display: block; height: 100%; width: 0; border-radius: 2px; background: linear-gradient(90deg, #ff8a1e, #a874ff) }
  @media (prefers-reduced-motion: reduce) { #song { transition: none } }
</style>
</head>
<body>
<div id="song"><img alt="" hidden><div><b></b><span></span><i><u></u></i></div></div>
<script>
  const box = document.getElementById("song"), picture = box.querySelector("img"), title = box.querySelector("b"), artist = box.querySelector("span"), bar = box.querySelector("u")
  const wishes = new URLSearchParams(location.search)
  if (wishes.get("side") === "right") box.classList.add("right")
  let song = null, at = 0
  picture.onerror = () => { picture.hidden = true }
  const show = (next) => {
    box.classList.toggle("on", Boolean(next))
    if (!next) return void (song = null)
    if (!song || song.title !== next.title || song.author !== next.author) {
      title.textContent = next.title
      artist.textContent = next.author
      picture.hidden = !next.cover || wishes.get("cover") === "0"
      if (!picture.hidden) picture.src = next.cover
    }
    song = next
    at = performance.now()
  }
  const ask = async () => {
    let wait = 4000
    try {
      const answer = await fetch("/api" + location.pathname, { cache: "no-store" })
      // A replaced address never comes back, so it is asked for only now and then.
      if (answer.status === 404) { show(null); wait = 60000 }
      else if (answer.ok) show((await answer.json()).song)
    } catch { wait = 10000 }
    setTimeout(ask, wait)
  }
  setInterval(() => {
    if (!song || !song.duration) return void (bar.style.width = "0")
    const now = song.position + (song.paused ? 0 : performance.now() - at)
    bar.style.width = Math.min(100, (now / song.duration) * 100) + "%"
  }, 500)
  ask()
</script>
</body>
</html>`

export function GET() {
  return new Response(PAGE, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })
}
