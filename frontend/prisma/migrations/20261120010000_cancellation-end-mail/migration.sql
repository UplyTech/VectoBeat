-- Review round 2, N2: was the mail with the end date delivered?
ALTER TABLE `contract_cancellations` ADD COLUMN `end_mail_sent_at` DATETIME(3) NULL;
