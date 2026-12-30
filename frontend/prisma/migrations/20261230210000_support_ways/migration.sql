-- Tickets from Discord and from the chat in the Control Panel, a look into the panel of a
-- server that its owner allows, the bot around the clock on request, and numbers per day.
-- Adds only.
ALTER TABLE `contact_messages`
    ADD COLUMN `discord_id` VARCHAR(32) NULL,
    ADD COLUMN `guild_id` VARCHAR(32) NULL,
    ADD COLUMN `guild_name` VARCHAR(120) NULL,
    ADD COLUMN `bot_state` JSON NULL;

CREATE INDEX `contact_messages_discord_idx` ON `contact_messages`(`discord_id`, `updated_at`);

CREATE TABLE `support_access` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(32) NOT NULL,
    `guild_name` VARCHAR(120) NULL,
    `ticket_id` VARCHAR(191) NULL,
    `asked_by` VARCHAR(32) NOT NULL,
    `asked_name` VARCHAR(100) NULL,
    `state` VARCHAR(8) NOT NULL DEFAULT 'waiting',
    `decided_by` VARCHAR(32) NULL,
    `decided_at` DATETIME(3) NULL,
    `ends_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `support_access_guild_idx`(`guild_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `always_on_requests` (
    `guild_id` VARCHAR(32) NOT NULL,
    `guild_name` VARCHAR(120) NOT NULL,
    `asked_by` VARCHAR(32) NULL,
    `reason` VARCHAR(500) NOT NULL DEFAULT '',
    `state` VARCHAR(8) NOT NULL DEFAULT 'waiting',
    `decided_by` VARCHAR(32) NULL,
    `decided_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `always_on_requests_state_idx`(`state`, `created_at`),
    PRIMARY KEY (`guild_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `team_days` (
    `day` VARCHAR(10) NOT NULL,
    `joined` INTEGER NOT NULL DEFAULT 0,
    `lost` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
