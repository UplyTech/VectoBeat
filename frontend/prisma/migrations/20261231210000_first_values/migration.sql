-- Data steps of the former migrations (prisma/history), which production never ran because the container used
-- `prisma db push`. Every step only touches rows from before its change, so that it does nothing on a new or
-- already clean database.

-- Accounts with 2FA on but without a secret could never pass a challenge. Sessions first: their condition
-- still sees two_factor_enabled = true.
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

-- Spare codes from before the salted hashes: they could be made while 2FA was off.
DELETE FROM `user_backup_codes` WHERE `code_hash` IS NULL;

-- Query strings in page views could hold session tokens, email or phone.
UPDATE `site_page_views` SET `path` = SUBSTRING_INDEX(`path`, '?', 1) WHERE `path` LIKE '%?%';
UPDATE `site_page_views` SET `referrer` = SUBSTRING_INDEX(`referrer`, '?', 1) WHERE `referrer` LIKE '%?%';
UPDATE `site_page_views` SET `referrer_path` = SUBSTRING_INDEX(`referrer_path`, '?', 1) WHERE `referrer_path` LIKE '%?%';

-- Sessions from the time when tokens were part of addresses end; everyone signs in once more.
UPDATE `user_sessions` SET `revoked_at` = CURRENT_TIMESTAMP(3) WHERE `revoked_at` IS NULL AND `created_at` < '2026-11-20 00:00:00.000';

-- Address hashes from before the keyed hash can be tried out.
UPDATE `site_page_views` SET `ip_hash` = NULL WHERE `ip_hash` IS NOT NULL AND `created_at` < '2026-11-20 00:00:00.000';

-- Sessions keep only the shortened address: IPv4 with last octet 0, IPv6 as /48.
UPDATE `user_sessions`
SET `ip_address` = CONCAT(SUBSTRING_INDEX(SUBSTRING(`ip_address`, 8), '.', 3), '.0')
WHERE LOWER(`ip_address`) REGEXP '^::ffff:[0-9]{1,3}([.][0-9]{1,3}){3}$';

UPDATE `user_sessions`
SET `ip_address` = CONCAT(SUBSTRING_INDEX(`ip_address`, '.', 3), '.0')
WHERE `ip_address` REGEXP '^[0-9]{1,3}([.][0-9]{1,3}){3}$';

UPDATE `user_sessions`
SET `ip_address` = CONCAT(
  LOWER(CONV(HEX(SUBSTRING(INET6_ATON(`ip_address`), 1, 2)), 16, 16)), ':',
  LOWER(CONV(HEX(SUBSTRING(INET6_ATON(`ip_address`), 3, 2)), 16, 16)), ':',
  LOWER(CONV(HEX(SUBSTRING(INET6_ATON(`ip_address`), 5, 2)), 16, 16)), '::/48'
)
WHERE `ip_address` LIKE '%:%'
  AND `ip_address` NOT LIKE '%/48'
  AND IS_IPV6(`ip_address`);

UPDATE `user_sessions`
SET `ip_address` = NULL
WHERE `ip_address` IS NOT NULL
  AND `ip_address` NOT REGEXP '^[0-9]{1,3}[.][0-9]{1,3}[.][0-9]{1,3}[.]0$'
  AND `ip_address` NOT LIKE '%::/48';

-- API token log: no address, place or browser of the caller.
UPDATE `api_token_events`
SET `metadata` = JSON_REMOVE(`metadata`, '$.ipAddress', '$.location', '$.userAgent')
WHERE `metadata` IS NOT NULL
  AND JSON_CONTAINS_PATH(`metadata`, 'one', '$.ipAddress', '$.location', '$.userAgent');

-- Nobody has used this switch since 19 November 2026.
UPDATE `user_privacy` SET `data_sharing` = false WHERE `data_sharing` = true;

-- First words for the filter of the community, only while the list is empty.
INSERT INTO `filter_words` (`word`)
SELECT `first`.`word` FROM (
  SELECT 'discord nitro gratis' AS `word`
  UNION ALL SELECT 'free nitro'
  UNION ALL SELECT 'nitro giveaway'
  UNION ALL SELECT 'steam gift'
  UNION ALL SELECT 'online casino'
  UNION ALL SELECT 'casino bonus'
  UNION ALL SELECT 'onlyfans'
  UNION ALL SELECT 'crypto giveaway'
  UNION ALL SELECT 't.me/'
  UNION ALL SELECT 'bit.ly/'
  UNION ALL SELECT 'hurensohn'
  UNION ALL SELECT 'wichser'
  UNION ALL SELECT 'missgeburt'
  UNION ALL SELECT 'kill yourself'
  UNION ALL SELECT 'kys'
  UNION ALL SELECT 'bring dich um'
  UNION ALL SELECT 'heil hitler'
  UNION ALL SELECT 'sieg heil'
) AS `first`
WHERE NOT EXISTS (SELECT 1 FROM `filter_words`);

-- Newsletter sign-ups from before double opt-in were never confirmed and may not get any mail (owner decision of
-- 31 December 2026). Every later sign-up has `confirmation_sent_at`; open ones end with the 30-day job.
DELETE FROM `newsletter_subscribers` WHERE `confirmed_at` IS NULL AND `confirmation_sent_at` IS NULL;
