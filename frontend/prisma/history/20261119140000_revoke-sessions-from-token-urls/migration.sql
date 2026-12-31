-- R7-7: until R6-3 the Discord login put the session token into the
-- redirect URL. The page-view tracker stored it (cleaned up by
-- 20261119130000), and it also sits in browser histories, proxy and server
-- logs and database backups, which cannot be mapped to single sessions.
-- Every session that exists at deploy time ends; every user signs in once
-- more. The Discord access token itself stays valid at Discord, but this
-- site accepts it only together with an active session row.
UPDATE `user_sessions` SET `revoked_at` = CURRENT_TIMESTAMP(3) WHERE `revoked_at` IS NULL;
