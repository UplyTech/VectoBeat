-- R6-3: the Discord login put the session token (and email, phone) into
-- the redirect URL, and the page-view tracker stored path and referrer
-- with their query strings. Remove every stored query string; the public
-- statistics never showed them (stripQuery).
UPDATE `site_page_views` SET `path` = SUBSTRING_INDEX(`path`, '?', 1) WHERE `path` LIKE '%?%';
UPDATE `site_page_views` SET `referrer` = SUBSTRING_INDEX(`referrer`, '?', 1) WHERE `referrer` LIKE '%?%';
UPDATE `site_page_views` SET `referrer_path` = SUBSTRING_INDEX(`referrer_path`, '?', 1) WHERE `referrer_path` LIKE '%?%';
