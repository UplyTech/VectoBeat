-- "Tell me when it starts" on the plan cards while sales are off: one mail when paid plans can be bought, then the row is deleted.
CREATE TABLE `plan_notices` (
  `id` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `discord_id` VARCHAR(191) NULL,
  `language` VARCHAR(12) NOT NULL DEFAULT 'en',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `confirmed_at` DATETIME(3) NULL,
  `confirmation_sent_at` DATETIME(3) NULL,
  `confirm_token_hash` VARCHAR(64) NULL,
  `unsubscribe_token` VARCHAR(64) NOT NULL,
  `sending_since` DATETIME(3) NULL,

  UNIQUE INDEX `plan_notices_email_key`(`email`),
  UNIQUE INDEX `plan_notices_confirm_token_hash_key`(`confirm_token_hash`),
  UNIQUE INDEX `plan_notices_unsubscribe_token_key`(`unsubscribe_token`),
  INDEX `plan_notices_discord_id_idx`(`discord_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
