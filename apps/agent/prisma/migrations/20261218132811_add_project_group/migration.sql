-- AlterTable
ALTER TABLE "Project" ADD COLUMN "group" TEXT;

-- CreateIndex
CREATE INDEX "Project_group_idx" ON "Project"("group");
