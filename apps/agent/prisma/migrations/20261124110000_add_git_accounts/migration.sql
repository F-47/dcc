-- CreateTable
CREATE TABLE "GitAccount" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "label" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "GitAccount_label_key" ON "GitAccount"("label");

-- CreateIndex
CREATE UNIQUE INDEX "GitAccount_email_key" ON "GitAccount"("email");
