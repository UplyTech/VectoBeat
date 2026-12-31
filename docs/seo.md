# Being found

Search engines and answer machines read the same pages as people. There is no second version for them.

## Languages

Every page has one address for each language: `/pricing` in English, `/pricing?lang=de` in German, and the same for each language that goes online later. Each page names its own address (`canonical`) and all others (`hreflang`, `x-default`). `lib/seo.ts` and `lib/language-address.ts` do that, a page only passes `path` and `language`.

- `proxy.ts` turns `?lang=` into the cookie `preferred_language`, until the browser is closed. A language chosen in the menu goes first, also when a link says something else.
- Legal pages and `/technik` keep their own rule: German without a parameter, English with `?lang=en`.
- Profiles and forum threads exist in one language and name no others (`oneLanguage`).

## What each page has

- Title, description, address, picture for link previews (drawn per page by `/api/share-picture`).
- Structured data where there is something to say: Organization, WebSite and SoftwareApplication (start page), Product (prices), BlogPosting, HowTo (guide), FAQPage (support, features), QAPage (forum), DefinedTermSet (glossary), ProfilePage, BreadcrumbList. Only things that stand on the page as well. No stars and no numbers of reviews: search engines do not accept those about one's own product.
- `noindex` on everything behind the sign-in, on orders and on legal pages. These are not blocked in `robots.txt`, because a crawler has to open a page to see it.

`tests/seo.test.ts` and `e2e/tests/findable.spec.ts` check this.

## Files

- `/sitemap.xml`: every page in every language. A date only where we know one.
- `/robots.txt`: one rule for everybody.
- `/llms.txt`: the website in short with links to guides, features and articles, made from the same lists as the pages ([llmstxt.org](https://llmstxt.org)).
- `/blog/feed.xml`: the blog for feed readers.

**Crawlers of answer machines are allowed.** Decision: the project wants to be found, everything public is meant to be quoted, and the code is open anyway. Forum threads and profiles are public as well; a profile only appears in search if its owner allows it. Whoever wants to change that adds a rule in `app/robots.ts`.

## Caching

Pages depend on language, country and sign-in and are not cached (`no-store`). The pieces they are made of are: scripts and styles for good, pictures and sounds for a day (`next.config.mjs`), link previews for a year, `llms.txt` for an hour, the feed for ten minutes. Data for public pages is kept on the server (`lib/site-cache.ts`). Texts are compressed by Next.js.

## Measuring

- **Search Console** needs an account and one entry in the DNS of the domain. No code, no cookie.
- **Our own statistics** (`docs/analytics.md`) count page views without cookies of others.
- **Google Analytics is not built in.** It would need consent, another recipient in the privacy policy and its scripts in the content policy. What it adds to Search Console and our own numbers does not justify that at present.
