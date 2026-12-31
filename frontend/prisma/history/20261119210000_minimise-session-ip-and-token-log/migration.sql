-- Data minimisation (#55, review M9): sessions keep only the shortened IP,
-- like sign-in events (IPv4 last octet 0, IPv6 /48 prefix as "a:b:c::/48"),
-- and an API token use keeps only time and token name.

-- Dots in REGEXP as [.]: in a MySQL string literal "\." would lose its
-- backslash and match any character (security review F9).

-- IPv4-mapped IPv6 (::ffff:a.b.c.d) first, so it is not treated as IPv6.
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
  AND LENGTH(INET6_ATON(`ip_address`)) = 16;

-- Anything left that is not a shortened address is dropped.
UPDATE `user_sessions`
SET `ip_address` = NULL
WHERE `ip_address` IS NOT NULL
  AND `ip_address` NOT REGEXP '^[0-9]{1,3}[.][0-9]{1,3}[.][0-9]{1,3}[.]0$'
  AND `ip_address` NOT LIKE '%::/48';

-- API token log: no IP address, place or browser of the caller.
UPDATE `api_token_events`
SET `metadata` = JSON_REMOVE(`metadata`, '$.ipAddress', '$.location', '$.userAgent')
WHERE `metadata` IS NOT NULL
  AND (JSON_CONTAINS_PATH(`metadata`, 'one', '$.ipAddress', '$.location', '$.userAgent'));
