-- Reverts 20261124160000_unify_git_accounts
-- Labels are rebuilt from the login. Accounts without a commit identity cannot be represented and are dropped.
ALTER TABLE "Project" DROP COLUMN "gitAccountId";
CREATE TABLE "old_GitAccount" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "label" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "loginHost" TEXT,
    "loginUsername" TEXT
);
INSERT INTO "old_GitAccount" ("id", "label", "name", "email", "createdAt", "updatedAt", "loginHost", "loginUsername")
SELECT "id", "username" || ' on ' || "host", "name", "email", "createdAt", "updatedAt", "host", "username"
FROM "GitAccount"
WHERE "name" IS NOT NULL AND "email" IS NOT NULL;
DROP TABLE "GitAccount";
ALTER TABLE "old_GitAccount" RENAME TO "GitAccount";
CREATE UNIQUE INDEX "GitAccount_label_key" ON "GitAccount"("label");
CREATE UNIQUE INDEX "GitAccount_loginHost_loginUsername_key" ON "GitAccount"("loginHost", "loginUsername");
