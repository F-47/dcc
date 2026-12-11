-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_WorkflowStep" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "workflowId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "projectId" INTEGER,
    "workspacePath" TEXT,
    "script" TEXT,
    "command" TEXT,
    "cwd" TEXT,
    "runIn" TEXT NOT NULL DEFAULT 'BACKGROUND',
    CONSTRAINT "WorkflowStep_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorkflowStep_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_WorkflowStep" ("command", "cwd", "id", "order", "projectId", "script", "workflowId", "workspacePath", "runIn") SELECT "command", "cwd", "id", "order", "projectId", "script", "workflowId", "workspacePath", CASE WHEN "openInTerminal" THEN 'TERMINAL' ELSE 'BACKGROUND' END FROM "WorkflowStep";
DROP TABLE "WorkflowStep";
ALTER TABLE "new_WorkflowStep" RENAME TO "WorkflowStep";
CREATE INDEX "WorkflowStep_workflowId_order_idx" ON "WorkflowStep"("workflowId", "order");
CREATE INDEX "WorkflowStep_projectId_idx" ON "WorkflowStep"("projectId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
