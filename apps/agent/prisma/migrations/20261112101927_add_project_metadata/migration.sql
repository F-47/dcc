-- CreateTable
CREATE TABLE "ProjectMetadata" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "projectId" INTEGER NOT NULL,
    "packageManager" TEXT,
    "framework" TEXT,
    "language" TEXT,
    "buildTool" TEXT,
    "isMonorepo" BOOLEAN NOT NULL DEFAULT false,
    "lastScannedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProjectMetadata_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMetadata_projectId_key" ON "ProjectMetadata"("projectId");
