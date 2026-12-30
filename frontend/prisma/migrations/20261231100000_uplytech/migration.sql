-- Connection to the UplyTech API (docs/uplytech-api.md). Both tables stay empty while it is off.
CREATE TABLE `uplytech_accounts` (
  `discord_id` VARCHAR(32) NOT NULL,
  `account_id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `linked_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `uplytech_events` (
  `id` VARCHAR(191) NOT NULL,
  `event` VARCHAR(32) NOT NULL,
  `data` JSON NOT NULL,
  `tries` INTEGER NOT NULL DEFAULT 0,
  `next_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  INDEX `uplytech_events_next_idx`(`next_at`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
