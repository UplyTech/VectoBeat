# Accessibility

Goal: WCAG 2.2, level AA, for website and Control Panel. What a machine can check, CI checks (`e2e/tests/accessibility.spec.ts`). The rest needs a person.

## State on 31 December 2026

axe-core 4.14, rules `wcag2a` to `wcag22aa` and `best-practice`, 1280 and 390 px wide, 34 public pages, 9 hidden ones, all parts of the Control Panel, account and choice of a server: no findings.

Found and corrected on the way:

- The name of copy buttons, votes, listeners and entries of the schedule did not contain the words on them. Voice control could not find them.
- Four pages went from the main heading straight to the third level.
- Small print on the coloured plan cards and coming lines of the lyrics had too little contrast.
- Two parts of the overview had the same name.

Also checked by test: the first Tab leads past the menu, the first 25 stops on the start page are visible, no page scrolls sideways at 320 px, no endless movement for people who want less.

## Not checked yet

- A screen reader (NVDA with Firefox, VoiceOver on a phone) through the main ways: sign in, choose a server, add a song, change the order, save a playlist, order a plan, cancel.
- Changing the order of the queue with the keyboard only, by a person who does that every day.
- The film on the home page has captions in the picture. What only the picture shows still has to be told in words.
- The team area apart from its start, translations and system.
- pa11y and Lighthouse. Both use axe or a part of the same rules, so they come last.

## Rules for new parts

- A button says in words what it does. If it has an `aria-label`, that contains the visible words.
- Text in `text-foreground/60` or stronger on dark ground. Nothing weaker for something that is meant to be read.
- Every page has one `h1`, and no level is left out. `Slips` has `level="h2"` for that.
- Targets are at least 24 px, those for the thumb 44 px.
- Errors stand next to the field, in words, with `role="alert"`.

The template of the public statement: [accessibility-statement.md](accessibility-statement.md).
