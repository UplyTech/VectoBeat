-- People who translate with us, languages that are online, and why a suggestion was declined.
ALTER TABLE `translation_suggestions` ADD COLUMN `reason` VARCHAR(500) NULL;

CREATE TABLE `translators` (
  `discord_id` VARCHAR(32) NOT NULL,
  `language` VARCHAR(12) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `wish` VARCHAR(1000) NOT NULL DEFAULT '',
  `show_name` BOOLEAN NOT NULL DEFAULT false,
  `state` VARCHAR(8) NOT NULL DEFAULT 'waiting',
  `message` VARCHAR(1000) NOT NULL DEFAULT '',
  `decided_by` VARCHAR(32) NULL,
  `decided_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `translators_state_idx`(`state`, `language`),
  PRIMARY KEY (`discord_id`, `language`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `online_languages` (
  `language` VARCHAR(12) NOT NULL,
  `since` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`language`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
