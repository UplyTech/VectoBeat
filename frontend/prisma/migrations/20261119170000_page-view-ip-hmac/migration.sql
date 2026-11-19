-- Issue #55: page views now keep an HMAC of the IP (key from
-- PAGEVIEW_IP_HMAC_SECRET). The unsalted SHA-256 values from before can be
-- reversed by hashing every IPv4 address; remove them. Distinct-visitor
-- counts for the time before this migration are lost.
UPDATE `site_page_views` SET `ip_hash` = NULL WHERE `ip_hash` IS NOT NULL;
