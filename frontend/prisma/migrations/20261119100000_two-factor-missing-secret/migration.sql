-- R6-6: accounts with 2FA marked on but without a secret (possible before
-- the server-side enforcement, via PUT without a code) cannot pass any
-- challenge and would stay locked out. They fall back to 2FA off and are
-- marked so the account page asks for a new setup.
ALTER TABLE `user_security`
ADD COLUMN `two_factor_setup_required` BOOLEAN NOT NULL DEFAULT false;

-- Release the pending sessions of exactly these accounts first (the
-- condition still sees two_factor_enabled = true).
UPDATE `user_sessions` s
JOIN `user_security` u ON u.`discord_id` = s.`discord_id`
SET s.`two_factor_pending` = false
WHERE u.`two_factor_enabled` = true
  AND (u.`two_factor_secret` IS NULL OR u.`two_factor_secret` = '')
  AND s.`revoked_at` IS NULL
  AND s.`two_factor_pending` = true;

UPDATE `user_security`
SET `two_factor_enabled` = false, `two_factor_setup_required` = true
WHERE `two_factor_enabled` = true AND (`two_factor_secret` IS NULL OR `two_factor_secret` = '');
