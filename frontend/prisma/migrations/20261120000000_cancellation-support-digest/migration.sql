-- Review round 2, N1: support gets single copies only for known addresses;
-- everything else is listed in an hourly digest. Existing rows count as notified.
ALTER TABLE `contract_cancellations` ADD COLUMN `support_notified_at` DATETIME(3) NULL;
UPDATE `contract_cancellations` SET `support_notified_at` = `received_at`;
