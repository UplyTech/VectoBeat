/** What the tests "account-deletion" share. */
import { NextRequest } from "next/server"
import { type Row } from "../fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

export const ME = "111111111111111111"
export const OTHER = "222222222222222222"

export const seed = (): Record<string, Row[]> => ({
  userProfile: [{ id: "p1", discordId: ME }, { id: "p2", discordId: OTHER }],
  userContact: [{ id: "c1", discordId: ME, email: "Me@Example.test" }],
  userSession: [{ id: "s1", discordId: ME }, { id: "s2", discordId: OTHER }],
  userLoginEvent: [{ id: "l1", discordId: ME }],
  userSecurity: [{ id: "sec1", discordId: ME }],
  userLinkedAccount: [{ id: "la1", discordId: ME }],
  blogComment: [{ id: "bc1", authorId: ME }, { id: "bc2", authorId: OTHER }],
  forumPost: [
    { id: "fp1", authorId: ME, threadId: "ft1", visibility: "public", createdAt: new Date(0) },
    { id: "fp2", authorId: OTHER, threadId: "ft1", visibility: "public", createdAt: new Date(60_000) },
    { id: "fp3", authorId: ME, threadId: "ft2", visibility: "public", createdAt: new Date(0) },
  ],
  forumThread: [{ id: "ft1", authorId: ME, authorName: "me", createdAt: new Date(0) }, { id: "ft2", authorId: ME, authorName: "me", createdAt: new Date(0) }],
  communityMember: [{ discordId: ME }],
  profileDesign: [{ discordId: ME }],
  pointBooking: [{ discordId: ME, amount: 5 }, { discordId: OTHER, amount: 5 }],
  achievementUnlock: [{ subject: "person", subjectId: ME }, { subject: "server", subjectId: "9" }],
  friendship: [{ personA: ME, personB: OTHER }],
  review: [{ discordId: ME }],
  idea: [{ id: "i1", authorId: ME, authorName: "me", votes: 2 }, { id: "i2", authorId: ME, authorName: "me", votes: 1 }],
  ideaVote: [{ ideaId: "i1", voterId: ME }, { ideaId: "i1", voterId: OTHER }, { ideaId: "i2", voterId: ME }],
  communityReport: [{ id: "r1", reporterId: ME }],
  newsletterSubscriber: [{ id: "n1", email: "me@example.test" }, { id: "n2", email: "other@example.test" }],
  subscription: [{ id: "sub-old", discordId: ME, status: "canceled" }],
  contactMessage: [{ id: "t1", email: "me@example.test" }],
  userInfraction: [{ id: "i1", discordId: ME }],
})

export const request = (body: unknown) =>
  new NextRequest(
    new Request("https://vectobeat.test/api/account/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  )
