-- Empty means: nobody has chosen a language yet. Mails then follow the browser instead of always being English.
ALTER TABLE `user_preferences` ALTER COLUMN `preferred_language` SET DEFAULT '';
