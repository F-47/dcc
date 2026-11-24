-- RedefineTables
-- Accounts that were linked to a login are kept. An account without a login cannot authenticate,
-- so it is not an account any more; its name and email still come from Git config.
CREATE TABLE "new_GitAccount" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "host" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_GitAccount" ("id", "host", "username", "name", "email", "createdAt", "updatedAt")
SELECT "id", lower("loginHost"), "loginUsername", "name", "email", "createdAt", "updatedAt"
FROM "GitAccount"
WHERE "loginHost" IS NOT NULL AND "loginUsername" IS NOT NULL;
DROP TABLE "GitAccount";
ALTER TABLE "new_GitAccount" RENAME TO "GitAccount";

-- CreateIndex
CREATE UNIQUE INDEX "GitAccount_host_username_key" ON "GitAccount"("host", "username");

-- AlterTable
ALTER TABLE "Project" ADD COLUMN "gitAccountId" INTEGER REFERENCES "GitAccount" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
