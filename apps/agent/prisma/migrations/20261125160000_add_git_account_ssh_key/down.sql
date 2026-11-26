-- Reverts 20261125160000_add_git_account_ssh_key
ALTER TABLE "GitAccount" DROP COLUMN "sshKeyPath";
