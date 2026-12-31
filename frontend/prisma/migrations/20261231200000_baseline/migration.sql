-- CreateTable
CREATE TABLE `user_profiles` (
    `discord_id` VARCHAR(191) NOT NULL,
    `encrypted_payload` LONGTEXT NOT NULL,
    `iv` VARCHAR(191) NOT NULL,
    `auth_tag` VARCHAR(191) NOT NULL,
    `guild_count` INTEGER NOT NULL DEFAULT 0,
    `last_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `welcome_sent_at` DATETIME(3) NULL,
    `username` VARCHAR(191) NULL,
    `display_name` VARCHAR(191) NULL,
    `avatar_url` VARCHAR(191) NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_profile_settings` (
    `discord_id` VARCHAR(191) NOT NULL,
    `handle` VARCHAR(191) NOT NULL,
    `profile_name` VARCHAR(191) NULL,
    `headline` VARCHAR(191) NULL,
    `bio` TEXT NULL,
    `location` VARCHAR(191) NULL,
    `website` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_profile_settings_handle_key`(`handle`),
    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `site_page_views` (
    `id` VARCHAR(191) NOT NULL,
    `path` VARCHAR(191) NOT NULL,
    `referrer` VARCHAR(191) NULL,
    `referrer_host` VARCHAR(191) NULL,
    `referrer_path` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `ip_hash` VARCHAR(191) NULL,
    `user_agent` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `site_page_views_path_created_idx`(`path`, `created_at`),
    INDEX `site_page_views_created_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bot_metric_snapshots` (
    `id` VARCHAR(191) NOT NULL,
    `recorded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `guild_count` INTEGER NOT NULL,
    `active_listeners` INTEGER NOT NULL,
    `total_streams` INTEGER NOT NULL,
    `uptime_percent` DOUBLE NOT NULL,
    `avg_response_ms` INTEGER NOT NULL,
    `voice_connections` INTEGER NOT NULL,
    `incidents_24h` INTEGER NOT NULL,
    `commands_24h` INTEGER NOT NULL,
    `shards_online` INTEGER NOT NULL,
    `shards_total` INTEGER NOT NULL,

    INDEX `bot_metric_snapshots_recorded_at_idx`(`recorded_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bot_usage_totals` (
    `key` VARCHAR(191) NOT NULL DEFAULT 'usage_totals',
    `total_streams` INTEGER NOT NULL DEFAULT 0,
    `commands_total` INTEGER NOT NULL DEFAULT 0,
    `incidents_total` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `analytics_snapshots` (
    `id` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `analytics_snapshots_created_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bot_activity_events` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `guild_id` VARCHAR(191) NULL,
    `success` BOOLEAN NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `bot_activity_events_created_idx`(`created_at`),
    INDEX `bot_activity_events_type_idx`(`type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `automation_actions` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NOT NULL,
    `tier` VARCHAR(191) NULL,
    `shard_id` INTEGER NULL,
    `action` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `automation_actions_guild_created_idx`(`guild_id`, `created_at`),
    INDEX `automation_actions_created_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `concierge_requests` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NOT NULL,
    `tier` VARCHAR(191) NULL,
    `contact` TEXT NULL,
    `summary` TEXT NOT NULL,
    `hours` INTEGER NOT NULL DEFAULT 1,
    `sla_minutes` INTEGER NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'open',
    `resolved_by` VARCHAR(191) NULL,
    `resolved_by_id` VARCHAR(191) NULL,
    `resolution_note` TEXT NULL,
    `responded_at` DATETIME(3) NULL,
    `resolved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `concierge_requests_guild_created_idx`(`guild_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `queue_snapshots` (
    `guild_id` VARCHAR(191) NOT NULL,
    `tier` VARCHAR(191) NULL,
    `payload` JSON NOT NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `queue_snapshots_expires_idx`(`expires_at`),
    PRIMARY KEY (`guild_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `success_pod_requests` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NOT NULL,
    `guild_name` VARCHAR(191) NULL,
    `tier` VARCHAR(191) NULL,
    `contact` TEXT NULL,
    `summary` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'submitted',
    `assigned_to` VARCHAR(191) NULL,
    `assigned_contact` VARCHAR(191) NULL,
    `submitted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `acknowledged_at` DATETIME(3) NULL,
    `scheduled_at` DATETIME(3) NULL,
    `scheduled_for` DATETIME(3) NULL,
    `resolved_at` DATETIME(3) NULL,
    `resolution_note` TEXT NULL,
    `created_by` VARCHAR(191) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `success_pod_requests_guild_submitted_idx`(`guild_id`, `submitted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `success_pod_events` (
    `id` VARCHAR(191) NOT NULL,
    `request_id` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `note` TEXT NULL,
    `actor` VARCHAR(191) NULL,
    `actor_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `success_pod_events_request_created_idx`(`request_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `scale_account_contacts` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NOT NULL,
    `manager_name` VARCHAR(191) NULL,
    `manager_email` VARCHAR(191) NULL,
    `manager_discord` VARCHAR(191) NULL,
    `escalation_channel` VARCHAR(191) NULL,
    `escalation_notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `scale_account_contacts_guild_id_key`(`guild_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `subscriptions` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NOT NULL,
    `guild_name` VARCHAR(191) NULL,
    `stripe_customer_id` VARCHAR(191) NULL,
    `tier` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'active',
    `monthly_price` DECIMAL(10, 2) NOT NULL,
    `current_period_start` DATETIME(3) NOT NULL,
    `current_period_end` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `subscriptions_discord_id_idx`(`discord_id`),
    INDEX `subscriptions_guild_id_idx`(`guild_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bot_commands` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `category` VARCHAR(191) NOT NULL,
    `usage` TEXT NULL,
    `place` INTEGER NOT NULL DEFAULT 0,
    `details` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bot_commands_category_name_key`(`category`, `name`),
    INDEX `bot_commands_category_idx`(`category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_contacts` (
    `discord_id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `stripe_customer_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_preferences` (
    `discord_id` VARCHAR(191) NOT NULL,
    `email_updates` BOOLEAN NOT NULL DEFAULT true,
    `product_updates` BOOLEAN NOT NULL DEFAULT true,
    `weekly_digest` BOOLEAN NOT NULL DEFAULT false,
    `sms_alerts` BOOLEAN NOT NULL DEFAULT false,
    `preferred_language` VARCHAR(191) NOT NULL DEFAULT '',
    `full_name` VARCHAR(191) NULL,
    `birth_date` VARCHAR(191) NULL,
    `address_country` VARCHAR(191) NULL,
    `address_state` VARCHAR(191) NULL,
    `address_city` VARCHAR(191) NULL,
    `address_street` VARCHAR(191) NULL,
    `address_house_number` VARCHAR(191) NULL,
    `address_postal_code` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_notifications` (
    `discord_id` VARCHAR(191) NOT NULL,
    `maintenance_alerts` BOOLEAN NOT NULL DEFAULT true,
    `downtime_alerts` BOOLEAN NOT NULL DEFAULT true,
    `release_notes` BOOLEAN NOT NULL DEFAULT true,
    `security_notifications` BOOLEAN NOT NULL DEFAULT true,
    `beta_program` BOOLEAN NOT NULL DEFAULT false,
    `community_events` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_privacy` (
    `discord_id` VARCHAR(191) NOT NULL,
    `profile_public` BOOLEAN NOT NULL DEFAULT false,
    `search_visibility` BOOLEAN NOT NULL DEFAULT true,
    `analytics_opt_in` BOOLEAN NOT NULL DEFAULT false,
    `data_sharing` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_security` (
    `discord_id` VARCHAR(191) NOT NULL,
    `two_factor_enabled` BOOLEAN NOT NULL DEFAULT false,
    `two_factor_secret` VARCHAR(191) NULL,
    `login_alerts` BOOLEAN NOT NULL DEFAULT true,
    `backup_codes_remaining` INTEGER NOT NULL DEFAULT 5,
    `active_sessions` INTEGER NOT NULL DEFAULT 1,
    `last_password_change` DATETIME(3) NULL,
    `two_factor_failed_attempts` INTEGER NOT NULL DEFAULT 0,
    `two_factor_locked_until` DATETIME(3) NULL,
    `two_factor_last_step` INTEGER NULL,
    `two_factor_window_start` DATETIME(3) NULL,
    `two_factor_consecutive_failures` INTEGER NOT NULL DEFAULT 0,
    `two_factor_setup_required` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_password_history` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_password_history_discord_id_idx`(`discord_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_bot_settings` (
    `discord_id` VARCHAR(191) NOT NULL,
    `auto_join_voice` BOOLEAN NOT NULL DEFAULT true,
    `announce_tracks` BOOLEAN NOT NULL DEFAULT true,
    `dj_mode` BOOLEAN NOT NULL DEFAULT false,
    `normalize_volume` BOOLEAN NOT NULL DEFAULT true,
    `default_volume` INTEGER NOT NULL DEFAULT 70,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_roles` (
    `discord_id` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'member',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_sessions` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `session_hash` VARCHAR(191) NOT NULL,
    `user_agent` TEXT NULL,
    `ip_address` VARCHAR(191) NULL,
    `location` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_active` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `revoked_at` DATETIME(3) NULL,
    `two_factor_pending` BOOLEAN NOT NULL DEFAULT false,
    `two_factor_failed_attempts` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `user_sessions_discord_id_session_hash_key`(`discord_id`, `session_hash`),
    INDEX `user_sessions_discord_id_idx`(`discord_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_login_events` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `session_id` VARCHAR(191) NULL,
    `ip_address` VARCHAR(191) NULL,
    `user_agent` TEXT NULL,
    `location` VARCHAR(191) NULL,
    `notified` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_login_events_discord_id_idx`(`discord_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_backup_codes` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `encrypted_code` VARCHAR(191) NULL,
    `iv` VARCHAR(191) NULL,
    `auth_tag` VARCHAR(191) NULL,
    `code_hash` VARCHAR(191) NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_backup_codes_discord_id_idx`(`discord_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_posts` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `excerpt` TEXT NULL,
    `content` LONGTEXT NOT NULL,
    `author` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NULL,
    `read_time` VARCHAR(191) NULL,
    `views` INTEGER NOT NULL DEFAULT 0,
    `featured` BOOLEAN NOT NULL DEFAULT false,
    `image` TEXT NULL,
    `published_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `announced_at` DATETIME(3) NULL,

    UNIQUE INDEX `blog_posts_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_plan` (
    `slug` VARCHAR(80) NOT NULL,
    `position` INTEGER NOT NULL,
    `state` VARCHAR(8) NOT NULL DEFAULT 'waiting',
    `edited` JSON NULL,
    `views` INTEGER NOT NULL DEFAULT 0,
    `published_at` DATETIME(3) NULL,

    INDEX `blog_plan_state_idx`(`state`, `position`),
    PRIMARY KEY (`slug`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_plan_settings` (
    `id` VARCHAR(8) NOT NULL,
    `running` BOOLEAN NOT NULL DEFAULT false,
    `hour` INTEGER NOT NULL DEFAULT 17,
    `every_days` INTEGER NOT NULL DEFAULT 2,
    `time_zone` VARCHAR(40) NOT NULL DEFAULT 'Europe/Berlin',
    `started_at` DATETIME(3) NULL,
    `next_at` DATETIME(3) NULL,
    `mailed_until` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_reactions` (
    `id` VARCHAR(191) NOT NULL,
    `post_identifier` VARCHAR(191) NOT NULL,
    `reaction` ENUM('up', 'down') NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `blog_reactions_post_identifier_reaction_key`(`post_identifier`, `reaction`),
    INDEX `blog_reactions_post_idx`(`post_identifier`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_reaction_votes` (
    `id` VARCHAR(191) NOT NULL,
    `post_identifier` VARCHAR(191) NOT NULL,
    `author_id` VARCHAR(191) NOT NULL,
    `reaction` ENUM('up', 'down') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `blog_reaction_votes_post_identifier_author_id_key`(`post_identifier`, `author_id`),
    INDEX `blog_reaction_votes_post_idx`(`post_identifier`),
    INDEX `blog_reaction_votes_author_idx`(`author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_comments` (
    `id` VARCHAR(191) NOT NULL,
    `post_identifier` VARCHAR(191) NOT NULL,
    `author_id` VARCHAR(191) NOT NULL,
    `author` VARCHAR(191) NOT NULL,
    `body` TEXT NOT NULL,
    `visibility` VARCHAR(12) NOT NULL DEFAULT 'public',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `blog_comments_post_idx`(`post_identifier`, `created_at`),
    INDEX `blog_comments_author_idx`(`author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `newsletter_subscribers` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `subscribed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `confirmed_at` DATETIME(3) NULL,
    `confirmation_sent_at` DATETIME(3) NULL,
    `confirm_token_hash` VARCHAR(64) NULL,
    `unsubscribe_token` VARCHAR(64) NULL,

    UNIQUE INDEX `newsletter_subscribers_email_key`(`email`),
    UNIQUE INDEX `newsletter_subscribers_confirm_token_hash_key`(`confirm_token_hash`),
    UNIQUE INDEX `newsletter_subscribers_unsubscribe_token_key`(`unsubscribe_token`),
    INDEX `newsletter_subscribers_confirmation_idx`(`confirmed_at`, `confirmation_sent_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

-- CreateTable
CREATE TABLE `newsletter_campaigns` (
    `id` VARCHAR(191) NOT NULL,
    `subject` VARCHAR(191) NOT NULL,
    `body` LONGTEXT NOT NULL,
    `sent_by` VARCHAR(191) NULL,
    `sent_at` DATETIME(3) NULL,
    `recipient_count` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contact_messages` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `company` VARCHAR(191) NULL,
    `topic` VARCHAR(191) NULL,
    `priority` VARCHAR(191) NOT NULL DEFAULT 'normal',
    `subject` VARCHAR(191) NULL,
    `message` LONGTEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'open',
    `response` LONGTEXT NULL,
    `responded_by` VARCHAR(191) NULL,
    `responded_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `source` VARCHAR(8) NULL,
    `assigned_to` VARCHAR(32) NULL,
    `assigned_name` VARCHAR(100) NULL,
    `discord_id` VARCHAR(32) NULL,
    `guild_id` VARCHAR(32) NULL,
    `guild_name` VARCHAR(120) NULL,
    `bot_state` JSON NULL,

    INDEX `contact_messages_discord_idx`(`discord_id`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contact_message_threads` (
    `id` VARCHAR(191) NOT NULL,
    `ticket_id` VARCHAR(191) NOT NULL,
    `author_id` VARCHAR(191) NULL,
    `author_name` VARCHAR(191) NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'user',
    `body` LONGTEXT NOT NULL,
    `attachments` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `contact_message_threads_ticket_id_idx`(`ticket_id`),
    INDEX `contact_message_threads_ticket_id_created_at_idx`(`ticket_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `server_settings` (
    `guild_id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `settings` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`guild_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `api_token_events` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NOT NULL,
    `token_id` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `actor_id` VARCHAR(191) NULL,
    `actor_name` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `api_token_events_guild_created_idx`(`guild_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `api_credentials` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NULL,
    `value_hash` VARCHAR(191) NOT NULL,
    `encrypted_value` LONGTEXT NOT NULL,
    `iv` VARCHAR(191) NOT NULL,
    `auth_tag` VARCHAR(191) NOT NULL,
    `status` ENUM('active', 'disabled') NOT NULL DEFAULT 'active',
    `created_by` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `deactivated_at` DATETIME(3) NULL,

    INDEX `api_credentials_type_status_idx`(`type`, `status`),
    INDEX `api_credentials_created_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `federation_peers` (
    `instance_id` VARCHAR(191) NOT NULL,
    `region` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `last_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `meta` JSON NULL,

    PRIMARY KEY (`instance_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `federation_broadcasts` (
    `id` VARCHAR(191) NOT NULL,
    `event` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `federation_broadcasts_created_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `incident_mirrors` (
    `id` VARCHAR(191) NOT NULL,
    `source_guild_id` VARCHAR(191) NOT NULL,
    `target_label` VARCHAR(191) NOT NULL,
    `tier` VARCHAR(191) NULL,
    `settings` JSON NOT NULL,
    `created_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `incident_mirror_guild_label_created_idx`(`source_guild_id`, `target_label`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `forum_categories` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `forum_categories_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `forum_threads` (
    `id` VARCHAR(191) NOT NULL,
    `category_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `summary` TEXT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'open',
    `author_id` VARCHAR(191) NULL,
    `author_name` VARCHAR(191) NULL,
    `tags` VARCHAR(191) NULL,
    `replies` INTEGER NOT NULL DEFAULT 0,
    `last_reply_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `visibility` VARCHAR(16) NOT NULL DEFAULT 'public',
    `discord_thread_id` VARCHAR(32) NULL,

    UNIQUE INDEX `forum_threads_discord_thread_id_key`(`discord_thread_id`),
    INDEX `forum_threads_category_idx`(`category_id`),
    INDEX `forum_threads_author_idx`(`author_id`),
    INDEX `forum_threads_created_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `forum_posts` (
    `id` VARCHAR(191) NOT NULL,
    `thread_id` VARCHAR(191) NOT NULL,
    `author_id` VARCHAR(191) NULL,
    `author_name` VARCHAR(191) NULL,
    `body` TEXT NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'member',
    `is_solution` BOOLEAN NOT NULL DEFAULT false,
    `visibility` VARCHAR(16) NOT NULL DEFAULT 'public',
    `source` VARCHAR(16) NOT NULL DEFAULT 'site',
    `discord_message_id` VARCHAR(32) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `forum_posts_discord_message_id_key`(`discord_message_id`),
    INDEX `forum_posts_thread_created_idx`(`thread_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `forum_events` (
    `id` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `entity_type` VARCHAR(191) NOT NULL,
    `entity_id` VARCHAR(191) NOT NULL,
    `actor_id` VARCHAR(191) NULL,
    `actor_name` VARCHAR(191) NULL,
    `actor_role` VARCHAR(191) NOT NULL DEFAULT 'member',
    `category_slug` VARCHAR(191) NULL,
    `thread_id` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `forum_events_created_idx`(`created_at`),
    INDEX `forum_events_thread_idx`(`thread_id`, `created_at`),
    INDEX `forum_events_category_idx`(`category_slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_linked_accounts` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `handle` VARCHAR(191) NOT NULL,
    `metadata` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `plugins` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `version` VARCHAR(191) NOT NULL,
    `author` VARCHAR(191) NOT NULL,
    `price` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `downloads` INTEGER NOT NULL DEFAULT 0,
    `rating` DOUBLE NOT NULL DEFAULT 0,
    `verified` BOOLEAN NOT NULL DEFAULT false,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `config_schema` JSON NULL,
    `verification_status` ENUM('PENDING', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `requires_dedicated_shard` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `plugins_name_idx`(`name`),
    INDEX `plugins_downloads_idx`(`downloads` DESC),
    INDEX `plugins_rating_idx`(`rating` DESC),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `plugin_sources` (
    `id` VARCHAR(191) NOT NULL,
    `plugin_id` VARCHAR(191) NOT NULL,
    `language` ENUM('PYTHON', 'JAVASCRIPT', 'TYPESCRIPT', 'LUA') NOT NULL,
    `filename` VARCHAR(191) NOT NULL,
    `content` LONGTEXT NOT NULL,
    `entry_point` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `plugin_installations` (
    `id` VARCHAR(191) NOT NULL,
    `plugin_id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NOT NULL,
    `config` JSON NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `installed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `plugin_installations_plugin_id_guild_id_key`(`plugin_id`, `guild_id`),
    INDEX `plugin_installations_guild_id_idx`(`guild_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `data_export_requests` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `download_url` TEXT NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enterprise_settings` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NOT NULL,
    `domain` VARCHAR(191) NULL,
    `sso_enabled` BOOLEAN NOT NULL DEFAULT false,
    `sso_provider` VARCHAR(191) NULL,
    `sso_config` JSON NULL,
    `branding` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `enterprise_settings_guild_id_key`(`guild_id`),
    UNIQUE INDEX `enterprise_settings_domain_key`(`domain`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bot_instances` (
    `id` VARCHAR(191) NOT NULL,
    `instance_id` VARCHAR(191) NOT NULL,
    `region` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'online',
    `last_heartbeat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `meta` JSON NULL,

    UNIQUE INDEX `bot_instances_instance_id_key`(`instance_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_infractions` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `reason` TEXT NOT NULL,
    `moderator_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_infractions_discord_idx`(`discord_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ban_appeals` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(191) NOT NULL,
    `infraction_id` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `message` TEXT NOT NULL,
    `moderator_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ban_appeals_discord_idx`(`discord_id`),
    INDEX `ban_appeals_infraction_idx`(`infraction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `music_tracks` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `artist` VARCHAR(191) NOT NULL,
    `genre` VARCHAR(191) NULL,
    `source_id_type` VARCHAR(191) NULL,
    `source_id` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `music_tracks_source_id_type_source_id_key`(`source_id_type`, `source_id`),
    INDEX `music_tracks_genre_idx`(`genre`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `music_recommendations` (
    `id` VARCHAR(191) NOT NULL,
    `from_track_id` VARCHAR(191) NOT NULL,
    `to_track_id` VARCHAR(191) NOT NULL,
    `weight` DOUBLE NOT NULL DEFAULT 1,
    `last_played_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `music_recommendations_from_track_id_to_track_id_key`(`from_track_id`, `to_track_id`),
    INDEX `music_recommendations_from_track_id_idx`(`from_track_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `music_learning_logs` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(191) NULL,
    `event` VARCHAR(191) NOT NULL,
    `details` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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
    `confirmation_channel` VARCHAR(24) NULL,
    `confirm_token_hash` VARCHAR(64) NULL,
    `confirm_token_expires_at` DATETIME(3) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `support_notified_at` DATETIME(3) NULL,
    `client_limited` BOOLEAN NOT NULL DEFAULT false,
    `end_mail_sent_at` DATETIME(3) NULL,
    `cancelled_subscriptions` INTEGER NULL,

    UNIQUE INDEX `contract_cancellations_confirm_token_hash_key`(`confirm_token_hash`),
    INDEX `contract_cancellations_received_idx`(`received_at`),
    INDEX `contract_cancellations_support_digest_idx`(`support_notified_at`, `client_limited`, `received_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contract_confirmations` (
    `subscription_id` VARCHAR(255) NOT NULL,
    `claimed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `sent_at` DATETIME(3) NULL,

    PRIMARY KEY (`subscription_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `community_members` (
    `discord_id` VARCHAR(32) NOT NULL,
    `rules_version` INTEGER NOT NULL DEFAULT 0,
    `rules_accepted_at` DATETIME(3) NULL,
    `helper` BOOLEAN NOT NULL DEFAULT false,
    `on_server` BOOLEAN NOT NULL DEFAULT false,
    `roles` JSON NULL,
    `checked_at` DATETIME(3) NULL,
    `discord_replies` VARCHAR(16) NULL,
    `profile_choice_at` DATETIME(3) NULL,
    `world_ranking` BOOLEAN NOT NULL DEFAULT false,
    `achievement_messages` BOOLEAN NOT NULL DEFAULT true,
    `mail_replies` DATETIME(3) NULL,
    `mail_ideas` DATETIME(3) NULL,
    `mail_token` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `community_members_mail_token_key`(`mail_token`),
    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `profile_designs` (
    `discord_id` VARCHAR(32) NOT NULL,
    `cover` VARCHAR(24) NOT NULL DEFAULT 'grooves',
    `colour` VARCHAR(24) NOT NULL DEFAULT 'orange',
    `record` VARCHAR(24) NOT NULL DEFAULT 'black',
    `sections` JSON NOT NULL,
    `shelf` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `community_reports` (
    `id` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(16) NOT NULL,
    `target_id` VARCHAR(64) NOT NULL,
    `reporter_id` VARCHAR(32) NOT NULL,
    `reason` VARCHAR(24) NOT NULL,
    `note` VARCHAR(500) NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'open',
    `handled_by` VARCHAR(32) NULL,
    `handled_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `community_reports_kind_target_id_reporter_id_key`(`kind`, `target_id`, `reporter_id`),
    INDEX `community_reports_status_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `filter_words` (
    `word` VARCHAR(80) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`word`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ideas` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(140) NOT NULL,
    `body` TEXT NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'open',
    `reason` VARCHAR(600) NULL,
    `author_id` VARCHAR(32) NULL,
    `author_name` VARCHAR(80) NULL,
    `visibility` VARCHAR(16) NOT NULL DEFAULT 'public',
    `votes` INTEGER NOT NULL DEFAULT 0,
    `discord_message_id` VARCHAR(32) NULL,
    `done_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ideas_status_idx`(`visibility`, `status`),
    INDEX `ideas_author_idx`(`author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `idea_votes` (
    `idea_id` VARCHAR(64) NOT NULL,
    `voter_id` VARCHAR(32) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idea_votes_voter_idx`(`voter_id`),
    PRIMARY KEY (`idea_id`, `voter_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `achievement_unlocks` (
    `subject` VARCHAR(8) NOT NULL,
    `subject_id` VARCHAR(32) NOT NULL,
    `achievement` VARCHAR(48) NOT NULL,
    `level` INTEGER NOT NULL,
    `unlocked_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`subject`, `subject_id`, `achievement`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `server_progress` (
    `guild_id` VARCHAR(32) NOT NULL,
    `counts` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`guild_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `point_bookings` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(32) NOT NULL,
    `amount` INTEGER NOT NULL,
    `reason` VARCHAR(24) NOT NULL,
    `ref` VARCHAR(96) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `point_bookings_discord_id_reason_ref_key`(`discord_id`, `reason`, `ref`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

-- CreateTable
CREATE TABLE `pro_days` (
    `id` VARCHAR(191) NOT NULL,
    `guild_id` VARCHAR(32) NOT NULL,
    `guild_name` VARCHAR(120) NULL,
    `discord_id` VARCHAR(32) NULL,
    `source` VARCHAR(16) NOT NULL,
    `days` INTEGER NOT NULL,
    `starts_at` DATETIME(3) NOT NULL,
    `ends_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `pro_days_guild_idx`(`guild_id`, `ends_at`),
    INDEX `pro_days_person_idx`(`discord_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `friendships` (
    `person_a` VARCHAR(32) NOT NULL,
    `person_b` VARCHAR(32) NOT NULL,
    `asked_by` VARCHAR(32) NOT NULL,
    `accepted_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `friendships_b_idx`(`person_b`),
    PRIMARY KEY (`person_a`, `person_b`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reviews` (
    `id` VARCHAR(191) NOT NULL,
    `discord_id` VARCHAR(32) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `server` VARCHAR(80) NULL,
    `rating` INTEGER NOT NULL,
    `message` VARCHAR(1200) NOT NULL,
    `uses_bot` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(16) NOT NULL DEFAULT 'waiting',
    `refusal` VARCHAR(300) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `published_at` DATETIME(3) NULL,

    UNIQUE INDEX `reviews_discord_id_key`(`discord_id`),
    INDEX `reviews_status_idx`(`status`, `published_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `weekly_playlists` (
    `id` VARCHAR(191) NOT NULL,
    `week` VARCHAR(8) NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `url` VARCHAR(300) NOT NULL,
    `author_id` VARCHAR(32) NULL,
    `author_name` VARCHAR(80) NULL,
    `visibility` VARCHAR(16) NOT NULL DEFAULT 'public',
    `votes` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `weekly_playlists_week_idx`(`week`, `visibility`),
    INDEX `weekly_playlists_author_idx`(`author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `weekly_votes` (
    `week` VARCHAR(8) NOT NULL,
    `voter_id` VARCHAR(32) NOT NULL,
    `playlist_id` VARCHAR(64) NOT NULL,

    INDEX `weekly_votes_playlist_idx`(`playlist_id`),
    PRIMARY KEY (`week`, `voter_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `community_events` (
    `id` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(12) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `body` VARCHAR(1000) NOT NULL,
    `starts_at` DATETIME(3) NOT NULL,
    `url` VARCHAR(300) NULL,
    `cancelled` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `community_events_start_idx`(`starts_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `party_servers` (
    `event_id` VARCHAR(64) NOT NULL,
    `guild_id` VARCHAR(32) NOT NULL,
    `guild_name` VARCHAR(120) NOT NULL,
    `joined_by` VARCHAR(32) NULL,
    `played_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `party_servers_person_idx`(`joined_by`),
    PRIMARY KEY (`event_id`, `guild_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `month_candidates` (
    `guild_id` VARCHAR(32) NOT NULL,
    `guild_name` VARCHAR(120) NOT NULL,
    `about` VARCHAR(400) NOT NULL,
    `invite` VARCHAR(120) NULL,
    `agreed_by` VARCHAR(32) NULL,
    `agreed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `month` VARCHAR(7) NULL,

    UNIQUE INDEX `month_candidates_month_key`(`month`),
    INDEX `month_candidates_person_idx`(`agreed_by`),
    PRIMARY KEY (`guild_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `community_outbox` (
    `id` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(24) NOT NULL,
    `payload` JSON NOT NULL,
    `tries` INTEGER NOT NULL DEFAULT 0,
    `next_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `community_outbox_next_idx`(`next_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
CREATE TABLE `translation_suggestions` (
    `id` VARCHAR(191) NOT NULL,
    `language` VARCHAR(12) NOT NULL,
    `source` TEXT NOT NULL,
    `source_hash` VARCHAR(64) NOT NULL,
    `text` TEXT NOT NULL,
    `status` VARCHAR(8) NOT NULL DEFAULT 'waiting',
    `reason` VARCHAR(500) NULL,
    `author_id` VARCHAR(32) NULL,
    `author_name` VARCHAR(60) NULL,
    `reviewed_by` VARCHAR(32) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `translation_suggestions_language_source_hash_author_id_key`(`language`, `source_hash`, `author_id`),
    INDEX `translation_suggestions_status_idx`(`status`, `language`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

-- CreateTable
CREATE TABLE `online_languages` (
    `language` VARCHAR(12) NOT NULL,
    `since` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`language`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
CREATE TABLE `uplytech_accounts` (
    `discord_id` VARCHAR(32) NOT NULL,
    `account_id` VARCHAR(64) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `linked_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`discord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `uplytech_events` (
    `id` VARCHAR(191) NOT NULL,
    `event` VARCHAR(32) NOT NULL,
    `data` JSON NOT NULL,
    `tries` INTEGER NOT NULL DEFAULT 0,
    `next_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `uplytech_events_next_idx`(`next_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bot_records` (
    `id` VARCHAR(64) NOT NULL,
    `key` TEXT NOT NULL,
    `guild_id` VARCHAR(32) NOT NULL,
    `kind` VARCHAR(8) NOT NULL,
    `value` LONGTEXT NOT NULL,
    `digest` VARCHAR(64) NOT NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `bot_records_guild_idx`(`guild_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `setting_values` (
    `key` VARCHAR(64) NOT NULL,
    `payload` TEXT NOT NULL,
    `iv` VARCHAR(32) NOT NULL,
    `tag` VARCHAR(32) NOT NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

-- CreateTable
CREATE TABLE `setting_revisions` (
    `version` INTEGER NOT NULL,
    `kind` VARCHAR(16) NOT NULL,
    `actor_id` VARCHAR(32) NULL,
    `actor_name` VARCHAR(100) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `setting_revisions_created_idx`(`created_at`),
    PRIMARY KEY (`version`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

-- CreateTable
CREATE TABLE `setting_state` (
    `id` INTEGER NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 0,
    `taken_over` JSON NOT NULL,
    `bot_version` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `setting_access` (
    `session_hash` VARCHAR(128) NOT NULL,
    `discord_id` VARCHAR(32) NOT NULL,
    `until` DATETIME(3) NOT NULL,

    INDEX `setting_access_until_idx`(`until`),
    PRIMARY KEY (`session_hash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `team_days` (
    `day` VARCHAR(10) NOT NULL,
    `joined` INTEGER NOT NULL DEFAULT 0,
    `lost` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_profile_settings` ADD CONSTRAINT `user_profile_settings_discord_id_fkey` FOREIGN KEY (`discord_id`) REFERENCES `user_profiles`(`discord_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `success_pod_events` ADD CONSTRAINT `success_pod_events_request_id_fkey` FOREIGN KEY (`request_id`) REFERENCES `success_pod_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_password_history` ADD CONSTRAINT `user_password_history_discord_id_fkey` FOREIGN KEY (`discord_id`) REFERENCES `user_profiles`(`discord_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contact_message_threads` ADD CONSTRAINT `contact_message_threads_ticket_id_fkey` FOREIGN KEY (`ticket_id`) REFERENCES `contact_messages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `forum_threads` ADD CONSTRAINT `forum_threads_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `forum_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `forum_posts` ADD CONSTRAINT `forum_posts_thread_id_fkey` FOREIGN KEY (`thread_id`) REFERENCES `forum_threads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `plugin_sources` ADD CONSTRAINT `plugin_sources_plugin_id_fkey` FOREIGN KEY (`plugin_id`) REFERENCES `plugins`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `plugin_installations` ADD CONSTRAINT `plugin_installations_plugin_id_fkey` FOREIGN KEY (`plugin_id`) REFERENCES `plugins`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ban_appeals` ADD CONSTRAINT `ban_appeals_infraction_id_fkey` FOREIGN KEY (`infraction_id`) REFERENCES `user_infractions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `music_recommendations` ADD CONSTRAINT `music_recommendations_from_track_id_fkey` FOREIGN KEY (`from_track_id`) REFERENCES `music_tracks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `music_recommendations` ADD CONSTRAINT `music_recommendations_to_track_id_fkey` FOREIGN KEY (`to_track_id`) REFERENCES `music_tracks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_mail_files` ADD CONSTRAINT `support_mail_files_mail_id_fkey` FOREIGN KEY (`mail_id`) REFERENCES `support_mails`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
