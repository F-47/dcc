-- DropIndex
DROP INDEX "GitAccount_email_key";

-- AlterTable
ALTER TABLE "GitAccount" ADD COLUMN "loginHost" TEXT;
ALTER TABLE "GitAccount" ADD COLUMN "loginUsername" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "GitAccount_loginHost_loginUsername_key" ON "GitAccount"("loginHost", "loginUsername");
