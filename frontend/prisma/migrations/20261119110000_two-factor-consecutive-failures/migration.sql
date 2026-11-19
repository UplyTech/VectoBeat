-- R6-1: failed 2FA codes in a row per account, over all windows and
-- sessions. Only a successful sign-in with a code (or the owner from a
-- confirmed session, or staff) resets it. From 10 on every failure locks
-- the challenge with exponential backoff; at 100 it stays locked for new
-- sign-ins (NIST SP 800-63B, 5.2.2).
ALTER TABLE `user_security`
ADD COLUMN `two_factor_consecutive_failures` INT NOT NULL DEFAULT 0;
