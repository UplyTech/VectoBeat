/** Invented people and servers, the same in seed.ts and in the tests. */
export const PERSON = { id: "800000000000000001", name: "mila", session: process.env.E2E_SESSION ?? "e2e-session-of-mila" }
export const SERVERS = {
  pro: { id: "900000000000000001", name: "Friday Lounge" },
  free: { id: "900000000000000002", name: "Study Hall" },
  withoutBot: { id: "900000000000000003", name: "Pixel Clan" },
}
