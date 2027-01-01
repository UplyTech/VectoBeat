/** Invented people and servers, the same in seed.ts and in the tests. */
export const PERSON = { id: "800000000000000001", name: "mila", session: process.env.E2E_SESSION ?? "e2e-session-of-mila" }
/** Signs in with a second step. The key for the codes is made up, like everything here. */
export const GUARDED = { id: "800000000000000002", name: "jonas", session: "e2e-session-of-jonas", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" }
export const SERVERS = {
  pro: { id: "900000000000000001", name: "Friday Lounge" },
  free: { id: "900000000000000002", name: "Study Hall" },
  withoutBot: { id: "900000000000000003", name: "Pixel Clan" },
}
