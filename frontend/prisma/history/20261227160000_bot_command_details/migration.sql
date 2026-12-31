-- The command list of the bot as it was last seen, shown while the bot is away.
ALTER TABLE `bot_commands`
  ADD COLUMN `place` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `details` JSON NULL;
