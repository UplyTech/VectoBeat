-- Server-side 2FA: a session is "pending" after the Discord login until the
-- TOTP challenge succeeds. Failed codes are counted per session (the
-- session is revoked after the limit) and per account in a time window; the
-- last accepted time step blocks code replay.
ALTER TABLE `user_sessions`
ADD COLUMN `two_factor_pending` BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN `two_factor_failed_attempts` INT NOT NULL DEFAULT 0;

ALTER TABLE `user_security`
ADD COLUMN `two_factor_failed_attempts` INT NOT NULL DEFAULT 0,
ADD COLUMN `two_factor_locked_until` DATETIME(3) NULL,
ADD COLUMN `two_factor_last_step` INT NULL,
ADD COLUMN `two_factor_window_start` DATETIME(3) NULL;

-- Sessions of accounts with 2FA were never checked on the server. They must
-- pass the challenge once.
UPDATE `user_sessions` s
JOIN `user_security` u ON u.`discord_id` = s.`discord_id`
SET s.`two_factor_pending` = true
WHERE u.`two_factor_enabled` = true AND s.`revoked_at` IS NULL;
