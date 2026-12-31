-- The series of articles (content/blog) with its plan. Adds only.
ALTER TABLE `blog_posts`
    ADD COLUMN `announced_at` DATETIME(3) NULL;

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
