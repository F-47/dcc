-- Reverts 20261124110000_add_git_accounts
DROP INDEX IF EXISTS "GitAccount_email_key";
DROP INDEX IF EXISTS "GitAccount_label_key";
DROP TABLE IF EXISTS "GitAccount";
