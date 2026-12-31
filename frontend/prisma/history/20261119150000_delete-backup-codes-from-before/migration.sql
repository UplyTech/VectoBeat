-- R7b-1: until this release the 2FA challenge did not accept backup codes,
-- and they could be generated while 2FA was off, also from a stolen earlier
-- session. With this release the challenge accepts them, and new ones need
-- an active 2FA and a current code (R7-2). Codes from before are deleted;
-- owners generate new ones on the account page.
DELETE FROM `user_backup_codes`;
