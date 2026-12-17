-- AlterTable
ALTER TABLE "ProjectTodo" ADD COLUMN "issueSyncPending" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "DismissedIssue" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "projectId" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    CONSTRAINT "DismissedIssue_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "DismissedIssue_projectId_url_key" ON "DismissedIssue"("projectId", "url");
