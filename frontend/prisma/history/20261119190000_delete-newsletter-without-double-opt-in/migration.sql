-- Review M11, owner decision 19.11.2026: sign-ups from before double
-- opt-in were never confirmed and get no newsletter, so there is no purpose
-- left for keeping them (Art. 5(1)(b), (e) GDPR). They are the rows without
-- confirmed_at and without confirmation_sent_at; every sign-up since double
-- opt-in sets confirmation_sent_at, and pending ones are removed by the
-- 30-day retention job. No re-consent mail is sent (Section 7 UWG).
-- Roll out only after the lawyer has confirmed this approach.
DELETE FROM `newsletter_subscribers`
WHERE `confirmed_at` IS NULL
  AND `confirmation_sent_at` IS NULL;
