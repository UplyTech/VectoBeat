-- Section 312k BGB: declarations from the cancellation button ("Vertraege
-- hier kuendigen"), stored with the time of receipt as proof. Deleted by the
-- retention job like other contract data (3 years from the end of the year
-- of receipt).
CREATE TABLE `contract_cancellations` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(254) NOT NULL,
  `discord_id` VARCHAR(64) NULL,
  `contract` VARCHAR(300) NOT NULL,
  `kind` VARCHAR(16) NOT NULL,
  `reason` TEXT NULL,
  `end_at` VARCHAR(10) NOT NULL,
  `language` VARCHAR(2) NOT NULL,
  `received_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `confirmation_sent_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`)
);

CREATE INDEX `contract_cancellations_received_idx` ON `contract_cancellations` (`received_at`);
