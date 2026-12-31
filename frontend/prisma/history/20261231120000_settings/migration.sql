-- Settings of the Control Panel (docs/settings.md). All values are encrypted.
CREATE TABLE `setting_values` (
  `key` VARCHAR(64) NOT NULL,
  `payload` TEXT NOT NULL,
  `iv` VARCHAR(32) NOT NULL,
  `tag` VARCHAR(32) NOT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `setting_drafts` (
  `key` VARCHAR(64) NOT NULL,
  `payload` TEXT NULL,
  `iv` VARCHAR(32) NULL,
  `tag` VARCHAR(32) NULL,
  `before` INTEGER NULL,
  `actor_id` VARCHAR(32) NOT NULL,
  `actor_name` VARCHAR(100) NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `setting_revisions` (
  `version` INTEGER NOT NULL,
  `kind` VARCHAR(16) NOT NULL,
  `actor_id` VARCHAR(32) NULL,
  `actor_name` VARCHAR(100) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`version`),
  INDEX `setting_revisions_created_idx`(`created_at`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `setting_changes` (
  `version` INTEGER NOT NULL,
  `key` VARCHAR(64) NOT NULL,
  `before_payload` TEXT NULL,
  `before_iv` VARCHAR(32) NULL,
  `before_tag` VARCHAR(32) NULL,
  `after_payload` TEXT NULL,
  `after_iv` VARCHAR(32) NULL,
  `after_tag` VARCHAR(32) NULL,

  PRIMARY KEY (`version`, `key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `setting_state` (
  `id` INTEGER NOT NULL,
  `version` INTEGER NOT NULL DEFAULT 0,
  `taken_over` JSON NOT NULL,
  `bot_version` INTEGER NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `setting_access` (
  `session_hash` VARCHAR(128) NOT NULL,
  `discord_id` VARCHAR(32) NOT NULL,
  `until` DATETIME(3) NOT NULL,

  PRIMARY KEY (`session_hash`),
  INDEX `setting_access_until_idx`(`until`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
