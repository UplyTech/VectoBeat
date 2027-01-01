import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { CANCELLATION_COPY, cancellationResponse, parseCancellation, submitCancellation } from "@/lib/contract-cancellation"
import { purgeExpiredPersonalData } from "@/lib/retention"
import { terms } from "@/lib/legal/terms"
import { privacy } from "@/lib/legal/privacy"
import { documentText, listOpenPlaceholders } from "@/lib/legal/types"
import { databaseSchema, sourceOf } from "./sources"
import { VALID, root } from "./support/contract-cancellation"

test("an address without account also gets the confirmation mail (owner decision)", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "someone-else@example.test" }],
  }
  const mails: Array<{ to: string }> = []
  const parsed = parseCancellation({ ...VALID, email: "victim@example.test" })
  assert.ok(parsed.ok)
  const { record, delivery } = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    send: async (mail) => {
      mails.push(mail)
      return { delivered: true }
    },
  })
  await delivery
  assert.equal(tables.contractCancellation.length, 1)
  assert.equal(record.channel, "email")
  assert.equal(record.confirmationSent, true)
  // Unknown address: no single copy to support, it is in the hourly digest (N1, R2).
  assert.deepEqual(mails.map((mail) => mail.to), ["victim@example.test"])
  assert.equal(tables.contractCancellation[0].confirmationChannel, "email", "channel kept server-side")
})

test("a failed confirmation mail is reported, the declaration is still stored", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "erika@example.test" }],
  }
  const parsed = parseCancellation({ ...VALID, language: "en" })
  assert.ok(parsed.ok)
  const { record, delivery } = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    send: async () => ({ delivered: false, reason: "Transport unavailable" }),
  })
  await delivery
  assert.equal(tables.contractCancellation.length, 1)
  assert.equal(tables.contractCancellation[0].confirmationSentAt, undefined)
  assert.equal(record.confirmationSent, false)
  assert.equal(record.channel, "page_failed")
})

test("declarations are deleted 3 years after the end of the year of receipt", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [
      { id: "old", receivedAt: new Date("2022-06-01T00:00:00Z") },
      { id: "kept", receivedAt: new Date("2024-01-15T00:00:00Z") },
    ],
  }
  const result = await purgeExpiredPersonalData(new Date("2026-11-19T12:00:00Z"), createFakePrisma(tables))
  assert.deepEqual(tables.contractCancellation.map((row) => row.id), ["kept"])
  assert.equal(result.contractCancellations, 1)
})

test("terms and privacy policy describe the button; the placeholder is gone", () => {
  assert.match(documentText(terms.de), /Schaltfläche „Verträge hier kündigen“ unten auf jeder Seite/)
  assert.match(documentText(terms.en), /button "Cancel contracts here" at the bottom of every page/)
  assert.doesNotMatch(listOpenPlaceholders(terms.de).join(" "), /312k/)
  assert.doesNotMatch(listOpenPlaceholders(terms.en).join(" "), /312k/)
  assert.match(documentText(privacy.de), /Verträge hier kündigen“, speichern wir Ihre Angaben[\s\S]*Eingangsbestätigung ohne Ihre frei eingegebenen Angaben\. Gehört die Adresse[\s\S]*Bestätigungslink/)
  assert.match(documentText(privacy.en), /Cancel contracts here", we store your details[\s\S]*without the details you typed in[\s\S]*confirmation link/)
  assert.match(documentText(terms.de), /Nötig ist nur die E-Mail-Adresse[\s\S]*automatisch zum Ende der Laufzeit/)
  assert.match(documentText(terms.en), /Only the email address is required[\s\S]*automatically at the end of the term/)
  const schema = databaseSchema()
  assert.match(schema, /model ContractCancellation \{[\s\S]*@@map\("contract_cancellations"\)/)
})

test("no account enumeration: answer and mail are the same for known and unknown addresses", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "known@example.test" }],
  }
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const send = async () => {
    await gate
    return { delivered: true }
  }
  const now = new Date("2026-11-19T14:05:09Z")
  const answer = async (email: string) => {
    const parsed = parseCancellation({ ...VALID, email })
    assert.ok(parsed.ok)
    // Returns although the mail is still pending: the time does not depend on the mail.
    const { record, delivery } = await submitCancellation(parsed.data, { db: createFakePrisma(tables), now, send })
    return { body: cancellationResponse(record), delivery, record }
  }
  const known = await answer("known@example.test")
  const unknown = await answer("unknown@example.test")
  const strip = (body: ReturnType<typeof cancellationResponse>) => ({
    ...body,
    reference: "K-X",
    summary: body.summary.filter(([label]) => !/E-Mail/.test(label)),
  })
  assert.deepEqual(Object.keys(known.body).sort(), ["receivedAt", "reference", "summary"])
  assert.deepEqual(strip(known.body), strip(unknown.body))
  assert.doesNotMatch(JSON.stringify(known.body), /channel|confirmationSent|email"/)
  release()
  await Promise.all([known.delivery, unknown.delivery])
  assert.equal(known.record.channel, "email")
  assert.equal(unknown.record.channel, "email")
  const route = sourceOf("app", "api", "contract-cancellation", "route.ts")
  assert.match(route, /NextResponse\.json\(cancellationResponse\(record\)\)/)
  assert.doesNotMatch(route, /channel|confirmationSent/)
  const form = sourceOf("components", "contract-cancellation-form.tsx")
  assert.doesNotMatch(form, /channel|savePageOnly|saveNoMail/)
  assert.match(CANCELLATION_COPY.de.save, /Wir schicken sie dir auch per E-Mail\./)
  assert.match(CANCELLATION_COPY.en.save, /We also send it to you by email\./)
  assert.doesNotMatch(CANCELLATION_COPY.de.save + CANCELLATION_COPY.en.save, /bestätigen wir zusätzlich|we also confirm by email/)
})
