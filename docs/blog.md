# Blog

Two kinds of articles appear on `/blog` as one list:

- **The plan**: prepared articles in `frontend/content/blog`, German and English. After the first one is published, the next follows every two days.
- **Own articles**: written under Team, Blog, stored in `blog_posts`, in one language, right away or on a date.

Code: `frontend/lib/blog`. `articles.ts` reads the files, `plan.ts` decides what comes when, `public.ts` is what the pages read, `weekly.ts` holds the job and the mail. Migration: `frontend/prisma/history/20261230220000_blog_plan` (only adds).

## An article of the plan

One folder per article, its name is the address:

```
frontend/content/blog/music-quiz/
  index.json   {"order": 6, "category": "evenings", "author": "team", "long": false, "picture": "quiz", "music": "synthwave", "needs": null}
  de.md, en.md
```

The first line of a text is `# Title`, the second the short text (at most 160 characters), the third is empty, then the article follows. Besides Markdown it can hold code blocks with the language `command`, `![…](shot:player)` for pictures of the product and `![…](scene:quiz)` for the skull. The possible values are in `articles.ts`, `tests/blog-articles.test.ts` names every mistake. On the running website a broken article is left out and written into the log.

The files are part of the Docker image. A new folder gets its row in `blog_plan` by itself.

## The plan

Under Team, Blog:

- **Publish the first article and start the plan** is the only thing that starts it. Before that nothing appears.
- The hour is German time, 17:00 without a choice, and stays the same in summer and winter.
- Pause and go on. After a pause the next article comes at the next possible time, nothing is made up for.
- Drag to change the order. Skip, bring back, show at once, take off the website. An article shown at once does not move the plan.
- Change title, short text and text per language. The changed version is stored in `blog_plan.edited`, the files stay as they are, and one can go back to them.

The job runs every minute on every instance of the website. The time of the next article is only moved on with a condition, so one instance wins and the article comes once. If the website was away, one article comes when it is back, and the next one two days later. `RETENTION_JOBS_DISABLED=true` also switches this job off.

## Where a new article is told

| Where | How |
| --- | --- |
| Our Discord server | Errand `article` in `community_outbox`. The bot posts title, short text, picture and a button into `COMMUNITY_BLOG_CHANNEL_ID`, in the language of the server. Without a channel nothing is posted. |
| Newsletter | One mail on Friday at 17:00 (Germany) with everything since the last one, own articles too. No mail without news. If the website was away at that time, the mail comes when it is back. It is marked as sent before it goes out: a restart in the middle can cost somebody a mail, but nobody gets it twice. |
| Control Panel | One line with "New" on the overview of a server, for two weeks or until it was opened or closed (`panel_blog_seen` in the browser). |
| Feed | `/blog/feed.xml` in English, `/blog/feed.xml?lang=de` in German. |

Own articles with a date ahead are told on Discord when they come out. An article dated back by more than a day is told nowhere.
