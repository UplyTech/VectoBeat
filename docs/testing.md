# Tests

| What | Where | Runs |
| --- | --- | --- |
| Website and API without a browser | `frontend/tests`, `npm test` | every pull request |
| Bot with an invented Discord and an invented Lavalink | `bot/tests`, `pytest -q` | every pull request |
| Website in a real browser | `e2e/` | pull requests that touch website or tests (`e2e.yml`) |
| Many visitors, many servers | `load/` | every night and by hand (`load.yml`) |

## In the browser

`e2e/` has its own `package.json`, so that website and bot carry none of these tools.

- `sign-in.spec.ts`: the way to Discord with a protected request, a closed door without a session, choosing a server.
- `plans.spec.ts`: what is locked without a plan, other people's servers, the order. The order at Stripe only runs with `PAYMENTS_ENABLED=true` and a test key (`sk_test_…`), in GitHub from the secret `STRIPE_TEST_KEY`. Without them the test says that it was skipped.
- `accessibility.spec.ts`: axe with the rules of WCAG 2.2 AA over every kind of page and every part of the Control Panel, at two widths, plus the Tab key and reduced motion.
- `layout.spec.ts`: no scrolling sideways at 320 px, which is 400 % zoom, with the long German words.
- `findable.spec.ts`: title, description, languages and structured data of every page, sitemap, hidden pages, and that nothing foreign is loaded before consent.
- `speed.spec.ts`: LCP, CLS, first byte and weight of the most important pages. Only CLS can fail, because it does not depend on the machine. The rest is in the summary of the run and in `vitals.json`.

The people and servers are invented (`e2e/people.ts`). `e2e/seed.ts` writes them through the functions of the website, and only into a database with "e2e" in its name.

Against a website that already runs on your computer:

```bash
cd frontend && DATABASE_URL=mysql://…/vectobeat_e2e node -r ./tests/register-ts.js ../e2e/seed.ts
cd ../e2e && npm ci && npx playwright install chromium
E2E_BASE_URL=http://localhost:3060 npx playwright test --workers=1
```

`E2E_PAGES=/pricing,/blog` checks only these pages, `E2E_CHROME=/usr/bin/google-chrome` takes an installed browser. With `SKIP_API_AUTH=1` the test "nobody can order without a session" fails, and it should.

## Under load

`node load/run.mjs` needs nothing but Node.js. The number of visitors grows, jumps to three times as many and then stays. Each one opens a page, reads for one to three seconds and opens the next. Result: `load-report/report.html` to look at and `report.json` for the next comparison.

- It fails when more than 1 % of the answers fail, or when an earlier report is given (`LOAD_BEFORE`) and p95 is more than one and a half times as high and more than 50 ms slower. Smaller differences come from the machines of GitHub, which are not all equally fast. There is no fixed limit in milliseconds: a number without a measurement would be made up.
- It refuses `vectobeat.uplytech.de`. A test there can take the website down for everybody.
- Nightly it runs against a copy that is built on the spot, and is compared with the last nightly run. By hand it can go against `staging-vectobeat.uplytech.de`. There the limits per address count, so the test copy has to let more through, or many answers are `429`.

`python load/bot.py --servers 500` lets real commands run on that many invented servers in the same moment. It measures our own code in one process: commands per second, how long one takes and how late the event loop gets. The answer of the music server is an assumption (20 ms). How fast Discord and Lavalink are needs a test on a real test copy.

Not covered: sound that is really played, and Discord itself. See the list in `docs/releasing.md`.
