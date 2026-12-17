-- AlterTable
ALTER TABLE "ProjectTodo" ADD COLUMN "issueUrl" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ProjectTodo_projectId_issueUrl_key" ON "ProjectTodo"("projectId", "issueUrl");
