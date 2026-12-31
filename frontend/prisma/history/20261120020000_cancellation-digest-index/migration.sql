-- Review R2: the hourly digest lists declarations from clients under their
-- limit first and reads open rows through an index instead of a table scan.
ALTER TABLE `contract_cancellations` ADD COLUMN `client_limited` BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX `contract_cancellations_support_digest_idx` ON `contract_cancellations` (`support_notified_at`, `client_limited`, `received_at`);
