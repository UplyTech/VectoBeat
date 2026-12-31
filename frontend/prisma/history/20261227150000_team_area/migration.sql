-- Team area: tickets with a person in charge, mails of the support mailbox,
-- internal notes, log of team actions, issue links and translation suggestions.
-- Adds only. The three text columns get room for whole mails; on databases
-- made with database.sql they already have this type.
ALTER TABLE `contact_messages`
    MODIFY COLUMN `message` LONGTEXT NOT NULL,
    MODIFY COLUMN `response` LONGTEXT NULL,
    ADD COLUMN `source` VARCHAR(8) NULL,
    ADD COLUMN `assigned_to` VARCHAR(32) NULL,
    ADD COLUMN `assigned_name` VARCHAR(100) NULL;

ALTER TABLE `contact_message_threads`
    MODIFY COLUMN `body` LONGTEXT NOT NULL;

CREATE TABLE `team_audit` (
    `id` VARCHAR(191) NOT NULL,
    `actor_id` VARCHAR(32) NOT NULL,
    `actor_name` VARCHAR(100) NULL,
    `area` VARCHAR(24) NOT NULL,
    `action` VARCHAR(48) NOT NULL,
    `target` VARCHAR(191) NULL,
    `details` JSON NULL,
    `ok` BOOLEAN NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `team_audit_created_idx`(`created_at`),
    INDEX `team_audit_target_idx`(`target`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ticket_notes` (
    `id` VARCHAR(191) NOT NULL,
    `ticket_id` VARCHAR(191) NOT NULL,
    `author_id` VARCHAR(32) NOT NULL,
    `author_name` VARCHAR(100) NULL,
    `body` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ticket_notes_ticket_idx`(`ticket_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `support_mails` (
    `id` VARCHAR(191) NOT NULL,
    `direction` VARCHAR(3) NOT NULL,
    `message_hash` VARCHAR(64) NOT NULL,
    `message_id` TEXT NOT NULL,
    `reference_ids` TEXT NULL,
    `ticket_id` VARCHAR(191) NULL,
    `from_name` VARCHAR(191) NULL,
    `from_address` VARCHAR(254) NOT NULL,
    `to_address` VARCHAR(254) NULL,
    `subject` VARCHAR(500) NULL,
    `text` LONGTEXT NOT NULL,
    `html` LONGTEXT NULL,
    `status` VARCHAR(8) NOT NULL DEFAULT 'new',
    `automatic` BOOLEAN NOT NULL DEFAULT false,
    `uid_validity` VARCHAR(24) NULL,
    `uid` INTEGER NULL,
    `received_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `support_mails_message_hash_key`(`message_hash`),
    INDEX `support_mails_status_idx`(`status`, `received_at`),
    INDEX `support_mails_ticket_idx`(`ticket_id`, `received_at`),
    INDEX `support_mails_from_idx`(`from_address`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `support_mail_files` (
    `id` VARCHAR(191) NOT NULL,
    `mail_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `type` VARCHAR(100) NOT NULL,
    `size` INTEGER NOT NULL,
    `refused` VARCHAR(8) NULL,
    `content` LONGBLOB NULL,

    INDEX `support_mail_files_mail_idx`(`mail_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `support_mail_files` ADD CONSTRAINT `support_mail_files_mail_id_fkey` FOREIGN KEY (`mail_id`) REFERENCES `support_mails`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE `team_issue_links` (
    `id` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(8) NOT NULL,
    `ref` VARCHAR(64) NOT NULL,
    `issue` INTEGER NOT NULL,
    `created_by` VARCHAR(32) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `team_issue_links_ref_idx`(`kind`, `ref`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `translation_suggestions` (
    `id` VARCHAR(191) NOT NULL,
    `language` VARCHAR(12) NOT NULL,
    `source` TEXT NOT NULL,
    `source_hash` VARCHAR(64) NOT NULL,
    `text` TEXT NOT NULL,
    `status` VARCHAR(8) NOT NULL DEFAULT 'waiting',
    `author_id` VARCHAR(32) NULL,
    `author_name` VARCHAR(60) NULL,
    `reviewed_by` VARCHAR(32) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `translation_suggestions_once`(`language`, `source_hash`, `author_id`),
    INDEX `translation_suggestions_status_idx`(`status`, `language`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
