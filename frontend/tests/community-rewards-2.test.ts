import test from "node:test"
import assert from "node:assert/strict"
import { chooseProfile } from "../lib/community/profile"
import { parseReview, reviewPlaces } from "../lib/reviews"
import { world, A } from "./support/community-rewards"

test("the profile question is only over once the choice is stored", async () => {
  const { db, all } = world()
  await assert.rejects(chooseProfile(A, true, async () => Promise.reject(new Error("away")), db))
  assert.equal((all.communityMember ?? []).length, 0)
  await chooseProfile(A, false, async () => undefined, db)
  assert.ok(all.communityMember[0].profileChoiceAt)
})

test("reviews need words, stars and consent, and other places need an address", () => {
  const good = { name: "Mila", rating: 2, message: "Works most of the time.", consent: true }
  assert.equal(parseReview(good)?.rating, 2)
  for (const bad of [{ ...good, consent: false }, { ...good, rating: 6 }, { ...good, message: "ok" }, null]) assert.equal(parseReview(bad), null)
  assert.deepEqual(reviewPlaces({ TRUSTPILOT_URL: "http://x", TOPGG_URL: "https://top.gg/bot/1" }).map((place) => place.name), ["top.gg"])
})
