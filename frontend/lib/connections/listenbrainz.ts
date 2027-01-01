/** ListenBrainz. */
import { send, KeyRefused, ServiceAway, type Net, type Heard } from "./net"

// ---------------------------------------------------------------- ListenBrainz
const LISTENBRAINZ = "https://api.listenbrainz.org/1"

export const listenbrainzUser = async (token: string, net: Net = {}) => {
  const answer = await send(net, `${LISTENBRAINZ}/validate-token`, { headers: { Authorization: `Token ${token}` } })
  if (answer.status === 401 || answer.body?.valid === false) throw new KeyRefused("listenbrainz")
  if (!answer.ok || !answer.body?.user_name) throw new ServiceAway(`listenbrainz ${answer.status}`)
  return String(answer.body.user_name)
}

export const listenbrainzSubmit = async (token: string, heard: Heard, net: Net = {}) => {
  const listen = {
    listened_at: heard.startedAt,
    track_metadata: {
      artist_name: heard.artist,
      track_name: heard.track,
      additional_info: { media_player: "Discord", submission_client: "VectoBeat", duration_ms: heard.seconds * 1000, ...(heard.uri ? { origin_url: heard.uri } : {}) },
    },
  }
  const answer = await send(net, `${LISTENBRAINZ}/submit-listens`, {
    method: "POST",
    headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ listen_type: "single", payload: [listen] }),
  })
  if (answer.status === 401) throw new KeyRefused("listenbrainz")
  if (!answer.ok) throw new ServiceAway(`listenbrainz ${answer.status}`)
}
