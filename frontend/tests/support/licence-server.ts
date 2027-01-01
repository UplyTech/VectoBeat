/** A licence server of our own for the tests. It signs like the one of UplyTech, with a key made for this run. */
import { generateKeyPairSync, sign } from "node:crypto"
import { b64urlEncode, canonicalJsonBytes } from "@uplytech/license-client"

const HOUR = 3_600_000
const make = () => generateKeyPairSync("ed25519")

export const licenceServer = () => {
  let pair = make()
  const world = {
    now: Date.parse("2027-01-01T12:00:00Z"),
    seat: null as string | null,
    away: false,
    signed: true,
    refusal: null as [number, string] | null,
    calls: [] as string[],
    publicKey: `lk_test:${pair.publicKey.export({ format: "jwk" }).x}`,
    foreignKey: () => { pair = make() },
    clock: () => new Date(world.now),
    later: (hours: number) => { world.now += hours * HOUR },
    fetch: (async (url: string, init: RequestInit) => {
      world.calls.push(String(url).split("/").at(-1)!)
      if (world.away) return new Response("<html>Bad gateway</html>", { status: 502 })
      const [status, answer] = world.refusal ?? (String(url).endsWith("heartbeat") ? [200, state()] : activate(JSON.parse(String(init.body))))
      return Response.json(typeof answer === "string" ? { error: { code: answer, message: "no" } } : answer, { status })
    }) as unknown as typeof fetch,
  }
  const state = () => ({
    license_id: "lic_1", product: "vectobeat-server", type: "perpetual", status: "active", tier: "standard", features: [], expires_at: null, seats: { total: 1, used: 1, available: 0 }, seat_id: 1,
    grace_period_days: 7, offline_valid_until: new Date(world.now + 14 * 24 * HOUR).toISOString(), next_check_after: new Date(world.now + 12 * HOUR).toISOString(), max_version: null, warnings: [],
  })
  const signed = (claims: Record<string, string>) => {
    const payload = canonicalJsonBytes(claims)
    return { alg: "Ed25519", key_id: "lk_test", payload: b64urlEncode(payload), signature: b64urlEncode(sign(null, payload, pair.privateKey)) }
  }
  const activate = (body: { license_key: string; nonce: string; device: { fingerprint: string } }): [number, unknown] => {
    if (body.license_key !== "VBS-TEST") return [404, "NotFoundError"]
    if (world.seat && world.seat !== body.device.fingerprint) return [409, "SeatLimitReached"]
    world.seat = body.device.fingerprint
    const claims = { license_id: "lic_1", product: "vectobeat-server", nonce: body.nonce, device_fingerprint: world.seat }
    return [201, { device_access_token: "a", device_refresh_token: "r", expires_in: 60, seat_id: 1, license: state(), signed_license: world.signed ? signed(claims) : null, warnings: [] }]
  }
  return world
}
