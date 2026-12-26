-- Owner decision 19.11.2026: every cancellation gets a mail with a link
-- "Kündigung zum Laufzeitende bestätigen". The token is stored only as its
-- SHA-256, used once and valid for 7 days. confirmed_at and
-- cancelled_subscriptions record what the click did.
ALTER TABLE `contract_cancellations`
  ADD COLUMN `confirm_token_hash` VARCHAR(64) NULL,
  ADD COLUMN `confirm_token_expires_at` DATETIME(3) NULL,
  ADD COLUMN `confirmed_at` DATETIME(3) NULL,
  ADD COLUMN `cancelled_subscriptions` INTEGER NULL;

CREATE UNIQUE INDEX `contract_cancellations_confirm_token_hash_key` ON `contract_cancellations` (`confirm_token_hash`);
