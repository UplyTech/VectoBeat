/** Examples in two languages. */
import { API_BASE } from "./shared"

export const JS_EXAMPLE = `const API = "${API_BASE}"

async function vectobeat(method, path, body) {
  const response = await fetch(API + path, {
    method,
    headers: {
      Authorization: \`Bearer \${process.env.VECTOBEAT_TOKEN}\`,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  })
  const answer = await response.json()
  if (!response.ok) throw new Error(\`\${answer.error.code}: \${answer.error.message}\`)
  return answer
}

const added = await vectobeat("POST", "/queue/tracks", { query: "Mono Fields Rooftop Static" })
console.log(added.title)

const { nowPlaying, queue } = await vectobeat("GET", "/queue")
console.log(nowPlaying?.title, queue.length)`

export const PYTHON_EXAMPLE = `import os
import requests

API = "${API_BASE}"
HEADERS = {"Authorization": f"Bearer {os.environ['VECTOBEAT_TOKEN']}"}


def vectobeat(method, path, body=None):
    response = requests.request(method, API + path, headers=HEADERS, json=body, timeout=15)
    answer = response.json()
    if not response.ok:
        raise RuntimeError(f"{answer['error']['code']}: {answer['error']['message']}")
    return answer


added = vectobeat("POST", "/queue/tracks", {"query": "Mono Fields Rooftop Static"})
print(added["title"])

state = vectobeat("GET", "/queue")
print(state["nowPlaying"], len(state["queue"]))`
