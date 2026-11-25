-- Reverts 20261125120000_add_manual_git_accounts
ALTER TABLE "GitAccount" DROP COLUMN "isManual";
