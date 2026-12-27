-- Community: forum with checks and Discord, ideas, achievements, points, profiles, friends, reviews and joint evenings.
-- Only additions; existing threads and posts stay public.

ALTER TABLE `forum_threads`
  ADD COLUMN `visibility` VARCHAR(16) NOT NULL DEFAULT 'public',
  ADD COLUMN `discord_thread_id` VARCHAR(32) NULL;
CREATE UNIQUE INDEX `forum_threads_discord_thread_id_key` ON `forum_threads`(`discord_thread_id`);

ALTER TABLE `forum_posts`
  ADD COLUMN `visibility` VARCHAR(16) NOT NULL DEFAULT 'public',
  ADD COLUMN `source` VARCHAR(16) NOT NULL DEFAULT 'site',
  ADD COLUMN `discord_message_id` VARCHAR(32) NULL;
CREATE UNIQUE INDEX `forum_posts_discord_message_id_key` ON `forum_posts`(`discord_message_id`);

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

  UNIQUE INDEX `community_reports_once`(`kind`, `target_id`, `reporter_id`),
  INDEX `community_reports_status_idx`(`status`, `created_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `filter_words` (
  `word` VARCHAR(80) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`word`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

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

CREATE TABLE `idea_votes` (
  `idea_id` VARCHAR(64) NOT NULL,
  `voter_id` VARCHAR(32) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `idea_votes_voter_idx`(`voter_id`),
  PRIMARY KEY (`idea_id`, `voter_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `achievement_unlocks` (
  `subject` VARCHAR(8) NOT NULL,
  `subject_id` VARCHAR(32) NOT NULL,
  `achievement` VARCHAR(48) NOT NULL,
  `level` INTEGER NOT NULL,
  `unlocked_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  PRIMARY KEY (`subject`, `subject_id`, `achievement`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `server_progress` (
  `guild_id` VARCHAR(32) NOT NULL,
  `counts` JSON NOT NULL,
  `updated_at` DATETIME(3) NOT NULL,

  PRIMARY KEY (`guild_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `point_bookings` (
  `id` VARCHAR(191) NOT NULL,
  `discord_id` VARCHAR(32) NOT NULL,
  `amount` INTEGER NOT NULL,
  `reason` VARCHAR(24) NOT NULL,
  `ref` VARCHAR(96) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `point_bookings_once`(`discord_id`, `reason`, `ref`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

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

CREATE TABLE `friendships` (
  `person_a` VARCHAR(32) NOT NULL,
  `person_b` VARCHAR(32) NOT NULL,
  `asked_by` VARCHAR(32) NOT NULL,
  `accepted_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `friendships_b_idx`(`person_b`),
  PRIMARY KEY (`person_a`, `person_b`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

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

CREATE TABLE `weekly_votes` (
  `week` VARCHAR(8) NOT NULL,
  `voter_id` VARCHAR(32) NOT NULL,
  `playlist_id` VARCHAR(64) NOT NULL,

  INDEX `weekly_votes_playlist_idx`(`playlist_id`),
  PRIMARY KEY (`week`, `voter_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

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

-- A first list. The team changes it at /community/moderation.
INSERT INTO `filter_words` (`word`) VALUES
  ('discord nitro gratis'),
  ('free nitro'),
  ('nitro giveaway'),
  ('steam gift'),
  ('online casino'),
  ('casino bonus'),
  ('onlyfans'),
  ('crypto giveaway'),
  ('t.me/'),
  ('bit.ly/'),
  ('hurensohn'),
  ('wichser'),
  ('missgeburt'),
  ('kill yourself'),
  ('kys'),
  ('bring dich um'),
  ('heil hitler'),
  ('sieg heil');
