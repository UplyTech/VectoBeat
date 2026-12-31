# What comes from the cache

Rule: whatever changes rarely is kept until it changes. Whatever has to be right at every moment is never kept.

| What | Kept | Read again |
| --- | --- | --- |
| Articles, forum, ideas, reviews, public profiles | `frontend/lib/site-cache.ts` | as soon as somebody writes (`changed("blog")`), otherwise after an hour, articles after ten minutes because they can be scheduled |
| Numbers on the home page and `/stats` | `frontend/lib/site-numbers.ts` | once an hour, the same for everybody |
| Command list | bot status, copy in `bot_commands` | 30 seconds, the copy only when the list changed |
| Releases for the changelog | Next.js data cache | see `frontend/lib/changelog.ts` |
| Exchange rates | Next.js data cache | once an hour |
| Pictures, sounds, films | browser | after a day, in the background |
| Scripts and styles | browser | never, their name changes with the content |
| Server settings in the bot | memory | when the panel saves, otherwise after `cache_ttl_seconds` |
| Search results in the bot | `bot/src/services/search_cache.py` | see there |

Never kept: what is playing, the queue, sign-in, rights, plans and payments, personal data.

Next.js cannot clear anything outside of a request. When a job changes something, `changed(...)` notes the time instead, and that time is part of the key. On other instances of the website it shows after ten minutes at the latest.

A new public page reads with `remembered(...)` and calls `changed(...)` where the data is written.
Empty results are not kept, so a short outage of the database does not stay on the page.
