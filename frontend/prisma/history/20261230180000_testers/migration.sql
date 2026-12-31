CREATE TABLE `testers` (
  `discord_id` VARCHAR(32) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `guild_id` VARCHAR(32) NOT NULL,
  `guild_name` VARCHAR(120) NOT NULL,
  `wish` VARCHAR(500) NOT NULL DEFAULT '',
  `show_name` BOOLEAN NOT NULL DEFAULT false,
  `state` VARCHAR(12) NOT NULL DEFAULT 'waiting',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `decided_at` DATETIME(3) NULL,

  INDEX `testers_state_idx`(`state`, `created_at`),
  PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
