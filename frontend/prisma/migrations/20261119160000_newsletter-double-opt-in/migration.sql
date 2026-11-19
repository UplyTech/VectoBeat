-- Issue #55: newsletter with double opt-in. Rows from before stay
-- unconfirmed (confirmed_at NULL) and get no newsletters; they have no
-- confirmation_sent_at, so the 30-day deletion of unconfirmed sign-ups does
-- not touch them. Whether to delete them is the operator's decision.
ALTER TABLE `newsletter_subscribers`
ADD COLUMN `confirmed_at` DATETIME(3) NULL,
ADD COLUMN `confirmation_sent_at` DATETIME(3) NULL,
ADD COLUMN `confirm_token_hash` VARCHAR(64) NULL,
ADD COLUMN `unsubscribe_token` VARCHAR(64) NULL;

CREATE UNIQUE INDEX `newsletter_subscribers_confirm_token_hash_key` ON `newsletter_subscribers`(`confirm_token_hash`);
CREATE UNIQUE INDEX `newsletter_subscribers_unsubscribe_token_key` ON `newsletter_subscribers`(`unsubscribe_token`);
CREATE INDEX `newsletter_subscribers_confirmation_idx` ON `newsletter_subscribers`(`confirmed_at`, `confirmation_sent_at`);
