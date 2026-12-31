-- Security review: how a cancellation was confirmed (email or page only)
-- is kept server-side; the public answer never says it.
ALTER TABLE `contract_cancellations` ADD COLUMN `confirmation_channel` VARCHAR(24) NULL;
