-- Reverts 20261124140000_add_git_account_login
-- Emails must be unique again, so this stops here if two accounts share one.
CREATE UNIQUE INDEX "GitAccount_email_key" ON "GitAccount"("email");
DROP INDEX IF EXISTS "GitAccount_loginHost_loginUsername_key";
ALTER TABLE "GitAccount" DROP COLUMN "loginUsername";
ALTER TABLE "GitAccount" DROP COLUMN "loginHost";
