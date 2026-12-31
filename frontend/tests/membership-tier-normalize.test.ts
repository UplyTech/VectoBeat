import test from "node:test"
import assert from "node:assert/strict"
import { MEMBERSHIP_TIERS, isMembershipTier, isSelfServiceTier, normalizeTierId } from "../lib/memberships"

test("normalizeTierId coerces casing and trims whitespace", () => {
  assert.equal(normalizeTierId("Free"), "free")
  assert.equal(normalizeTierId("  starter "), "starter")
  assert.equal(normalizeTierId("PRO"), "pro")
  assert.equal(normalizeTierId("EnterPrise"), "enterprise")
})

test("normalizeTierId defaults unknown values to free", () => {
  assert.equal(normalizeTierId("enterpris"), "free")
  assert.equal(normalizeTierId(""), "free")
  assert.equal(normalizeTierId(null), "free")
  assert.equal(normalizeTierId(undefined), "free")
})

test("isMembershipTier recognises canonical ids", () => {
  assert.equal(isMembershipTier("starter"), true)
  assert.equal(isMembershipTier("Starter"), true)
  assert.equal(isMembershipTier("premium"), false)
  assert.equal(isMembershipTier(null), false)
})

test("there are four plans: free first, enterprise on request last", () => {
  assert.deepEqual(Object.keys(MEMBERSHIP_TIERS), ["free", "starter", "pro", "enterprise"])
  assert.equal(MEMBERSHIP_TIERS.free.monthlyPrice, 0)
  assert.equal(MEMBERSHIP_TIERS.enterprise.monthlyPrice, null)
  assert.equal(MEMBERSHIP_TIERS.enterprise.yearlyPrice, null)
  assert.deepEqual(
    (["free", "starter", "pro", "enterprise"] as const).filter((tier) => isSelfServiceTier(tier)),
    ["starter", "pro"],
  )
})

test("retired plans keep their customers on the matching new plan", () => {
  assert.equal(normalizeTierId("GrOwTh"), "pro")
  assert.equal(normalizeTierId(" scale "), "enterprise")
  assert.equal(isMembershipTier("growth"), false)
  assert.equal(normalizeTierId("constructor"), "free")
})
