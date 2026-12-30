-- Connections to music services and Twitch, and browsers that want to be told something. Keys are encrypted.
CREATE TABLE `user_connections` (
  `id` VARCHAR(191) NOT NULL,
  `discord_id` VARCHAR(32) NOT NULL,
  `service` VARCHAR(24) NOT NULL,
  `username` VARCHAR(120) NOT NULL,
  `payload` TEXT NOT NULL,
  `iv` VARCHAR(32) NOT NULL,
  `tag` VARCHAR(32) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_used_at` DATETIME(3) NULL,
  `broken_at` DATETIME(3) NULL,

  UNIQUE INDEX `user_connections_discord_id_service_key`(`discord_id`, `service`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `server_connections` (
  `id` VARCHAR(191) NOT NULL,
  `guild_id` VARCHAR(32) NOT NULL,
  `service` VARCHAR(24) NOT NULL,
  `username` VARCHAR(120) NULL,
  `created_by` VARCHAR(32) NOT NULL,
  `payload` TEXT NOT NULL,
  `iv` VARCHAR(32) NOT NULL,
  `tag` VARCHAR(32) NOT NULL,
  `lookup_hash` VARCHAR(64) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_used_at` DATETIME(3) NULL,
  `broken_at` DATETIME(3) NULL,

  UNIQUE INDEX `server_connections_lookup_hash_key`(`lookup_hash`),
  UNIQUE INDEX `server_connections_guild_id_service_key`(`guild_id`, `service`),
  INDEX `server_connections_created_by_idx`(`created_by`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `push_devices` (
  `id` VARCHAR(191) NOT NULL,
  `discord_id` VARCHAR(32) NOT NULL,
  `endpoint_hash` VARCHAR(64) NOT NULL,
  `payload` TEXT NOT NULL,
  `iv` VARCHAR(32) NOT NULL,
  `tag` VARCHAR(32) NOT NULL,
  `label` VARCHAR(80) NOT NULL DEFAULT '',
  `language` VARCHAR(12) NOT NULL DEFAULT 'en',
  `wants_next` BOOLEAN NOT NULL DEFAULT false,
  `wants_bot` BOOLEAN NOT NULL DEFAULT false,
  `wants_support` BOOLEAN NOT NULL DEFAULT false,
  `wants_evening` BOOLEAN NOT NULL DEFAULT false,
  `guild_ids` VARCHAR(2000) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_used_at` DATETIME(3) NULL,

  UNIQUE INDEX `push_devices_endpoint_hash_key`(`endpoint_hash`),
  INDEX `push_devices_discord_id_idx`(`discord_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
