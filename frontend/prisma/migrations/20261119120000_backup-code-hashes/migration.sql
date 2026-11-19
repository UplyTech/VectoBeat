-- R6-12: backup codes are stored as salted scrypt hashes (code_hash).
-- Codes from before stay encrypted and usable once until the next
-- regeneration; new rows leave the encrypted columns empty.
ALTER TABLE `user_backup_codes`
MODIFY `encrypted_code` VARCHAR(191) NULL,
MODIFY `iv` VARCHAR(191) NULL,
MODIFY `auth_tag` VARCHAR(191) NULL,
ADD COLUMN `code_hash` VARCHAR(191) NULL;
