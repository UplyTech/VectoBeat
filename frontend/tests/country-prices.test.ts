import assert from "node:assert/strict"
import test from "node:test"
import { countryOptions, currencyOf, detectCountry, localeFor } from "../lib/country"
import { parseEcbRates, priceFormatter, usableRate } from "../lib/exchange-rates"

const XML = `<?xml version="1.0" encoding="UTF-8"?><gesmes:Envelope><Cube><Cube time='2026-12-24'>
<Cube currency='USD' rate='1.1700'/><Cube currency='JPY' rate='183.10'/><Cube currency='CHF' rate='0.9300'/><Cube currency='XXX' rate='0'/></Cube></Cube></gesmes:Envelope>`

test("the country comes from the choice, then from the browser", () => {
  assert.equal(detectCountry("CH", "de-DE,de;q=0.9"), "CH")
  assert.equal(detectCountry(null, "fr-CH, fr;q=0.9, en;q=0.8"), "CH")
  assert.equal(detectCountry(null, "pl"), "PL")
  // "en" alone says nothing about a country, no header (crawlers) neither.
  assert.equal(detectCountry(null, "en"), null)
  assert.equal(detectCountry(null, null), null)
  assert.equal(detectCountry("<b>", "zz-ZZZZ"), null)
})

test("dates and numbers follow the country, the words follow the language", () => {
  assert.equal(localeFor("en", "US"), "en-US")
  assert.equal(localeFor("de", "CH"), "de-CH")
  assert.equal(localeFor("en", null), "en-GB")
})

test("euro countries and countries without a daily rate pay in euro", () => {
  assert.equal(currencyOf("DE"), "EUR")
  assert.equal(currencyOf("BG"), "EUR")
  assert.equal(currencyOf("US"), "USD")
  assert.equal(currencyOf("LI"), "CHF")
  assert.equal(currencyOf("AR"), "EUR")
  assert.equal(currencyOf(null), "EUR")
})

test("the ECB file is read, broken rows are left out", () => {
  const rates = parseEcbRates(XML)
  assert.equal(rates?.date, "2026-12-24")
  assert.deepEqual(rates?.rates, { USD: 1.17, JPY: 183.1, CHF: 0.93 })
  assert.equal(parseEcbRates("<html>blocked</html>"), null)
})

test("an old rate is not used", () => {
  const rates = parseEcbRates(XML)
  assert.equal(usableRate(rates, "USD", new Date("2026-12-29T10:00:00Z")), 1.17)
  assert.equal(usableRate(rates, "USD", new Date("2027-01-10T10:00:00Z")), null)
  assert.equal(usableRate(rates, "PLN", new Date("2026-12-25T10:00:00Z")), null)
  assert.equal(usableRate(null, "USD", new Date()), null)
})

test("prices are converted and written the way the country does it", () => {
  const plain = (value: string) => value.replace(/[\u00a0\u202f]/g, " ")
  assert.equal(plain(priceFormatter("de-DE", { currency: "EUR", rate: 1 })(6.99)), "6,99 €")
  assert.equal(plain(priceFormatter("de-DE", { currency: "EUR", rate: 1 })(0)), "0 €")
  assert.equal(priceFormatter("en-US", { currency: "USD", rate: 1.17 })(6.99), "$8.18")
  assert.equal(priceFormatter("en-US", { currency: "USD", rate: 1.17 })(0), "$0")
  assert.match(plain(priceFormatter("ja-JP", { currency: "JPY", rate: 183.1 })(6.99)), /1,280/)
})

test("every country in the list has a name and only known currencies", () => {
  const list = countryOptions("de")
  assert.ok(list.length > 40)
  assert.ok(list.every((entry) => entry.name && entry.name !== entry.code))
  assert.equal(list.find((entry) => entry.code === "CH")?.currency, "CHF")
})
