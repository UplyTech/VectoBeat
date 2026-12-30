# Error reports to Sentry

Website and bot can report errors to Sentry. Both only do so with `SENTRY_DSN`. The bot takes `SENTRY_DSN_BOT` first, so that it has a project of its own.

| Variable | Effect |
| --- | --- |
| `SENTRY_DSN` | Address of the project of the website. Empty: nothing is loaded and nothing is sent. |
| `SENTRY_DSN_BOT` | Address of the project of the bot. |
| `SENTRY_ENVIRONMENT` | Name of the installation, `production` if empty (bot). |

Before switching it on: choose the EU region when creating the organization, conclude the data processing agreement in Sentry (Settings, Legal & Compliance), and check the entry in the privacy policy, section 15.

## What is sent

`frontend/lib/error-sentry.ts` and `bot/src/utils/error_report.py` build each report from a short list: kind and message of the error, file, function, line and the lines of code around it, version, time, on the website also the pattern of the route (`/api/team/tickets/[id]`, not the address), in the bot the text of the log line without its values.

Messages are cleaned of mail addresses, IP addresses, Discord IDs, keys and everything after a question mark. Names inside an error message cannot be recognized, so do not write any into errors.

Not sent: accounts, requests, cookies, headers, forms, breadcrumbs, values of variables, names of servers, sessions, performance data. Tests send a report to a local server and look at what arrives (`tests/error-report.test.ts`, `bot/tests/test_error_report.py`).

Website: everything that goes through `logError`, and errors of pages and routes that nobody caught, at most 30 a minute. Errors that only happen in the browser are not reported, because that would tell Sentry the IP address of the visitor. Bot: every log line of level error.
